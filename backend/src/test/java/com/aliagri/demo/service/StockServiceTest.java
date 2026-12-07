package com.aliagri.demo.service;

import com.aliagri.demo.model.*;
import com.aliagri.demo.repository.ProductRepository;
import com.aliagri.demo.repository.SaleItemAllocationRepository;
import com.aliagri.demo.repository.StockLotRepository;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.ArgumentCaptor;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.web.server.ResponseStatusException;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.util.List;
import java.util.Optional;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyList;
import static org.mockito.ArgumentMatchers.anyLong;
import static org.mockito.Mockito.*;

/**
 * Unit test of StockService. No Spring, no database.
 *
 * The goal is to lock the stock rules that, if wrong, let the shop sell
 * phantom stock or silently corrupt quantities:
 * - a sale line must be fully covered by explicit lot picks;
 * - a pick cannot exceed what the lot has left;
 * - a pick must target a lot of the same product;
 * - a purchase whose lot has been consumed cannot be cancelled.
 *
 * User-facing errors must be 4xx with a French message, never 500.
 */
@ExtendWith(MockitoExtension.class)
class StockServiceTest {

    @Mock
    private StockLotRepository lots;

    @Mock
    private SaleItemAllocationRepository allocations;

    @Mock
    private ProductRepository products;

    @InjectMocks
    private StockService stockService;

    // ---- helpers ----------------------------------------------------------

    private static Product product(long id, String name) {
        Product p = new Product(name, "LIC-" + id, null, BigDecimal.ZERO, null);
        p.setId(id);
        p.setActive(true);
        return p;
    }

    private static StockLot lot(long id, Product product, BigDecimal initial, BigDecimal remaining, BigDecimal cost) {
        StockLot l = new StockLot();
        l.setId(id);
        l.setProduct(product);
        l.setInitialQuantity(initial);
        l.setRemainingQuantity(remaining);
        l.setUnitCost(cost);
        l.setReceivedDate(LocalDate.of(2026, 12, 1));
        l.setSource(StockLot.Source.PURCHASE);
        return l;
    }

    private static SaleItem saleItem(Product product, BigDecimal quantity) {
        SaleItem item = new SaleItem(product, quantity, BigDecimal.TEN);
        item.setId(1L);
        return item;
    }

    // ---- allocate: input validation (400) --------------------------------

    @Test
    void allocate_nullPicks_is400_withFrenchMessage() {
        SaleItem item = saleItem(product(1, "Pesticide"), BigDecimal.ONE);

        assertThatThrownBy(() -> stockService.allocate(item, null))
                .isInstanceOfSatisfying(ResponseStatusException.class, e -> {
                    assertThat(e.getStatusCode().value()).isEqualTo(400);
                    assertThat(e.getReason()).contains("Choisissez le lot");
                });

        verifyNoInteractions(lots, allocations, products);
    }

    @Test
    void allocate_emptyPicks_is400_withFrenchMessage() {
        SaleItem item = saleItem(product(1, "Pesticide"), BigDecimal.ONE);

        assertThatThrownBy(() -> stockService.allocate(item, List.of()))
                .isInstanceOfSatisfying(ResponseStatusException.class, e -> {
                    assertThat(e.getStatusCode().value()).isEqualTo(400);
                    assertThat(e.getReason()).contains("Choisissez le lot");
                });

        verifyNoInteractions(lots, allocations, products);
    }

    @Test
    void allocate_sumLessThanSold_is400_withFrenchMessage() {
        SaleItem item = saleItem(product(1, "Pesticide"), BigDecimal.valueOf(5));

        assertThatThrownBy(() -> stockService.allocate(item,
                List.of(new StockService.LotPick(10L, BigDecimal.valueOf(3)))))
                .isInstanceOfSatisfying(ResponseStatusException.class, e -> {
                    assertThat(e.getStatusCode().value()).isEqualTo(400);
                    assertThat(e.getReason()).contains("doivent égaler la quantité vendue");
                });

        verifyNoInteractions(lots, allocations);
    }

    @Test
    void allocate_sumGreaterThanSold_is400_withFrenchMessage() {
        SaleItem item = saleItem(product(1, "Pesticide"), BigDecimal.valueOf(3));

        assertThatThrownBy(() -> stockService.allocate(item,
                List.of(new StockService.LotPick(10L, BigDecimal.valueOf(5)))))
                .isInstanceOfSatisfying(ResponseStatusException.class, e -> {
                    assertThat(e.getStatusCode().value()).isEqualTo(400);
                    assertThat(e.getReason()).contains("doivent égaler la quantité vendue");
                });

        verifyNoInteractions(lots, allocations);
    }

    @Test
    void allocate_zeroAndNegativePicksAreIgnored_soSumMismatchIs400() {
        SaleItem item = saleItem(product(1, "Pesticide"), BigDecimal.valueOf(2));

        assertThatThrownBy(() -> stockService.allocate(item, List.of(
                new StockService.LotPick(10L, BigDecimal.ZERO),
                new StockService.LotPick(11L, BigDecimal.valueOf(-1)))))
                .isInstanceOfSatisfying(ResponseStatusException.class,
                        e -> assertThat(e.getStatusCode().value()).isEqualTo(400));

        verifyNoInteractions(lots, allocations);
    }

    // ---- allocate: state conflicts (409) ---------------------------------

    @Test
    void allocate_lotOfAnotherProduct_is409() {
        Product wanted = product(1, "Pesticide");
        Product other = product(2, "Engrais");
        SaleItem item = saleItem(wanted, BigDecimal.ONE);

        StockLot foreign = lot(10L, other, BigDecimal.TEN, BigDecimal.TEN, BigDecimal.ONE);
        when(lots.lockByIds(any())).thenReturn(List.of(foreign));

        assertThatThrownBy(() -> stockService.allocate(item,
                List.of(new StockService.LotPick(10L, BigDecimal.ONE))))
                .isInstanceOfSatisfying(ResponseStatusException.class, e -> {
                    assertThat(e.getStatusCode().value()).isEqualTo(409);
                    assertThat(e.getReason()).contains("Lot invalide");
                });

        verify(allocations, never()).save(any());
        verify(products, never()).save(any());
    }

    @Test
    void allocate_insufficientRemainingInLot_is409() {
        Product p = product(1, "Pesticide");
        SaleItem item = saleItem(p, BigDecimal.valueOf(5));

        StockLot small = lot(10L, p, BigDecimal.valueOf(2), BigDecimal.valueOf(2), BigDecimal.ONE);
        when(lots.lockByIds(any())).thenReturn(List.of(small));

        assertThatThrownBy(() -> stockService.allocate(item,
                List.of(new StockService.LotPick(10L, BigDecimal.valueOf(5)))))
                .isInstanceOfSatisfying(ResponseStatusException.class, e -> {
                    assertThat(e.getStatusCode().value()).isEqualTo(409);
                    assertThat(e.getReason()).contains("Stock insuffisant");
                });

        verify(allocations, never()).save(any());
        verify(products, never()).save(any());
    }

    // ---- allocate: happy path --------------------------------------------

    @Test
    void allocate_exactMatch_acrossTwoLots_decrementsAndSavesAllocationsAndSyncsStock() {
        Product p = product(1, "Pesticide");
        SaleItem item = saleItem(p, BigDecimal.valueOf(5));

        StockLot a = lot(10L, p, BigDecimal.valueOf(3), BigDecimal.valueOf(3), BigDecimal.valueOf(2));
        StockLot b = lot(11L, p, BigDecimal.valueOf(4), BigDecimal.valueOf(4), BigDecimal.valueOf(2.5));
        when(lots.lockByIds(any())).thenReturn(List.of(a, b));
        when(lots.sumRemaining(1L)).thenReturn(BigDecimal.valueOf(2));

        stockService.allocate(item, List.of(
                new StockService.LotPick(10L, BigDecimal.valueOf(3)),
                new StockService.LotPick(11L, BigDecimal.valueOf(2))));

        assertThat(a.getRemainingQuantity()).isEqualByComparingTo("0");
        assertThat(b.getRemainingQuantity()).isEqualByComparingTo("2");

        ArgumentCaptor<SaleItemAllocation> saved = ArgumentCaptor.forClass(SaleItemAllocation.class);
        verify(allocations, times(2)).save(saved.capture());
        assertThat(saved.getAllValues())
                .extracting(SaleItemAllocation::getQuantity)
                .containsExactlyInAnyOrder(new BigDecimal("3"), new BigDecimal("2"));
        assertThat(saved.getAllValues())
                .allSatisfy(al -> assertThat(al.getSaleItem()).isSameAs(item));

        verify(products).save(p);
        assertThat(p.getStockQuantity()).isEqualByComparingTo("2");
    }

    // ---- cancelReceive ---------------------------------------------------

    @Test
    void cancelReceive_consumedLot_is409_withAccentedFrenchMessage() {
        PurchaseItem pi = new PurchaseItem();
        pi.setId(5L);

        StockLot consumed = lot(10L, product(1, "Pesticide"),
                BigDecimal.TEN, BigDecimal.valueOf(7), BigDecimal.ONE);
        when(lots.findByPurchaseItemId(5L)).thenReturn(Optional.of(consumed));
        when(lots.lockByIds(List.of(10L))).thenReturn(List.of(consumed));

        assertThatThrownBy(() -> stockService.cancelReceive(pi))
                .isInstanceOfSatisfying(ResponseStatusException.class, e -> {
                    assertThat(e.getStatusCode().value()).isEqualTo(409);
                    assertThat(e.getReason()).contains("déjà entamé").contains("annulé");
                });

        verify(lots, never()).delete(any());
        verify(products, never()).save(any());
    }

    @Test
    void cancelReceive_untouchedLot_deletesAndSyncsStock() {
        PurchaseItem pi = new PurchaseItem();
        pi.setId(5L);

        Product p = product(1, "Pesticide");
        StockLot intact = lot(10L, p, BigDecimal.TEN, BigDecimal.TEN, BigDecimal.ONE);
        when(lots.findByPurchaseItemId(5L)).thenReturn(Optional.of(intact));
        when(lots.lockByIds(List.of(10L))).thenReturn(List.of(intact));
        when(lots.sumRemaining(1L)).thenReturn(BigDecimal.ZERO);

        stockService.cancelReceive(pi);

        verify(lots).delete(intact);
        verify(products).save(p);
        assertThat(p.getStockQuantity()).isEqualByComparingTo("0");
    }

    @Test
    void cancelReceive_noLotForPurchaseItem_doesNothing() {
        PurchaseItem pi = new PurchaseItem();
        pi.setId(5L);
        when(lots.findByPurchaseItemId(5L)).thenReturn(Optional.empty());

        stockService.cancelReceive(pi);

        verify(lots, never()).lockByIds(any());
        verify(lots, never()).delete(any());
        verify(products, never()).save(any());
    }

    // ---- openingStock ----------------------------------------------------

    @Test
    void openingStock_zeroOrNegative_isNoOp() {
        Product p = product(1, "Pesticide");

        stockService.openingStock(p, BigDecimal.ZERO);
        stockService.openingStock(p, BigDecimal.valueOf(-3));

        verifyNoInteractions(lots, products);
    }

    @Test
    void openingStock_positive_createsAnOpeningLotAndSyncsStock() {
        Product p = product(1, "Pesticide");
        when(lots.sumRemaining(1L)).thenReturn(BigDecimal.valueOf(4));

        stockService.openingStock(p, BigDecimal.valueOf(4), BigDecimal.valueOf(1.5));

        ArgumentCaptor<StockLot> saved = ArgumentCaptor.forClass(StockLot.class);
        verify(lots).save(saved.capture());
        StockLot lot = saved.getValue();
        assertThat(lot.getSource()).isEqualTo(StockLot.Source.OPENING);
        assertThat(lot.getInitialQuantity()).isEqualByComparingTo("4");
        assertThat(lot.getRemainingQuantity()).isEqualByComparingTo("4");
        assertThat(lot.getUnitCost()).isEqualByComparingTo("1.5");

        verify(products).save(p);
        assertThat(p.getStockQuantity()).isEqualByComparingTo("4");
    }

    // ---- restoreSale -----------------------------------------------------

    @Test
    void restoreSale_withNoItems_isNoOp() {
        Sale sale = new Sale();
        sale.setId(1L);
        // no items

        stockService.restoreSale(sale);

        verifyNoInteractions(allocations, lots, products);
    }

    @Test
    void restoreSale_withNoAllocationsFound_isNoOp() {
        Product p = product(1, "Pesticide");
        Sale sale = new Sale();
        sale.setId(1L);
        SaleItem item = saleItem(p, BigDecimal.ONE);
        sale.addItem(item);

        when(allocations.findBySaleItemIdIn(any())).thenReturn(List.of());

        stockService.restoreSale(sale);

        verify(lots, never()).lockByIds(any());
        verify(allocations, never()).deleteAll(any());
        verify(products, never()).save(any());
    }

    @Test
    void restoreSale_withAllocations_addsBackToLotsAndDeletesAllocations() {
        Product p = product(1, "Pesticide");
        Sale sale = new Sale();
        sale.setId(1L);
        SaleItem item = saleItem(p, BigDecimal.valueOf(2));
        sale.addItem(item);

        StockLot lot = lot(10L, p, BigDecimal.TEN, BigDecimal.valueOf(2), BigDecimal.ONE);
        SaleItemAllocation allocation = new SaleItemAllocation();
        allocation.setSaleItem(item);
        allocation.setStockLot(lot);
        allocation.setQuantity(BigDecimal.valueOf(2));

        when(allocations.findBySaleItemIdIn(any())).thenReturn(List.of(allocation));
        when(lots.lockByIds(List.of(10L))).thenReturn(List.of(lot));
        when(lots.sumRemaining(1L)).thenReturn(BigDecimal.valueOf(4));

        stockService.restoreSale(sale);

        assertThat(lot.getRemainingQuantity()).isEqualByComparingTo("4");
        verify(allocations).deleteAll(List.of(allocation));
        verify(products).save(p);
        assertThat(p.getStockQuantity()).isEqualByComparingTo("4");
    }
}