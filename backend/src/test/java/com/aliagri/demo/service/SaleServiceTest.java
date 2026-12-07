package com.aliagri.demo.service;

import com.aliagri.demo.dto.saledto.SaleRequest;
import com.aliagri.demo.model.Customer;
import com.aliagri.demo.model.Product;
import com.aliagri.demo.model.Sale;
import com.aliagri.demo.repository.CustomerRepository;
import com.aliagri.demo.repository.ProductRepository;
import com.aliagri.demo.repository.SaleRepository;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.web.server.ResponseStatusException;

import java.math.BigDecimal;
import java.util.List;
import java.util.Optional;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyList;
import static org.mockito.Mockito.*;

/**
 * Unit test of SaleService. No Spring, no database.
 *
 * The goal is to lock the user-facing error contract: which HTTP status and
 * which French message each predictable failure produces. A
 * ResponseStatusException
 * becomes the matching HTTP status when it reaches the controller, so asserting
 * here is the cheapest way to guarantee the frontend alert is correct.
 */
@ExtendWith(MockitoExtension.class)
class SaleServiceTest {

    @Mock
    private SaleRepository saleRepository;

    @Mock
    private CustomerRepository customerRepository;

    @Mock
    private ProductRepository productRepository;

    @Mock
    private StockService stockService;

    @InjectMocks
    private SaleService saleService;

    // ---- helpers ----------------------------------------------------------

    private static SaleRequest singleItemRequest(Long customerId, Long productId,
            BigDecimal quantity,
            List<SaleRequest.AllocationRequest> allocations) {
        return new SaleRequest(customerId,
                List.of(new SaleRequest.SaleItemRequest(productId, quantity, BigDecimal.TEN, allocations)));
    }

    private static Customer customer(long id, String name) {
        Customer c = new Customer(name, "CIN-" + id, "Address");
        c.setId(id);
        return c;
    }

    private static Product product(long id, String name, boolean active) {
        Product p = new Product(name, "LIC-" + id, null, BigDecimal.TEN, null);
        p.setId(id);
        p.setActive(active);
        return p;
    }

    private static Sale persistedSale(Long id, Customer customer) {
        Sale sale = new Sale(customer);
        sale.setId(id);
        return sale;
    }

    // ---- createSale: predictable failures become 4xx, not 500 -----------

    @Test
    void createSale_missingCustomer_is404_withFrenchMessage() {
        when(customerRepository.findById(99L)).thenReturn(Optional.empty());

        assertThatThrownBy(() -> saleService.createSale(
                singleItemRequest(99L, 1L, BigDecimal.ONE, null)))
                .isInstanceOfSatisfying(ResponseStatusException.class, e -> {
                    assertThat(e.getStatusCode().value()).isEqualTo(404);
                    assertThat(e.getReason()).contains("Client introuvable");
                });

        verifyNoInteractions(saleRepository, stockService);
    }

    @Test
    void createSale_missingProduct_is404_withFrenchMessage() {
        when(customerRepository.findById(1L)).thenReturn(Optional.of(customer(1L, "A")));
        when(productRepository.findById(5L)).thenReturn(Optional.empty());

        assertThatThrownBy(() -> saleService.createSale(
                singleItemRequest(1L, 5L, BigDecimal.ONE, null)))
                .isInstanceOfSatisfying(ResponseStatusException.class, e -> {
                    assertThat(e.getStatusCode().value()).isEqualTo(404);
                    assertThat(e.getReason()).contains("Produit introuvable");
                });

        verify(saleRepository, never()).save(any());
    }

    @Test
    void createSale_archivedProduct_is400_withFrenchMessage() {
        when(customerRepository.findById(1L)).thenReturn(Optional.of(customer(1L, "A")));
        when(productRepository.findById(5L)).thenReturn(Optional.of(product(5L, "Pesticide", false)));

        assertThatThrownBy(() -> saleService.createSale(
                singleItemRequest(1L, 5L, BigDecimal.ONE, null)))
                .isInstanceOfSatisfying(ResponseStatusException.class, e -> {
                    assertThat(e.getStatusCode().value()).isEqualTo(400);
                    assertThat(e.getReason()).contains("archivé");
                });

        verify(saleRepository, never()).save(any());
    }

    @Test
    void createSale_withoutLotPicks_isPropagatedFromStockService_as400() {
        when(customerRepository.findById(1L)).thenReturn(Optional.of(customer(1L, "A")));
        when(productRepository.findById(5L)).thenReturn(Optional.of(product(5L, "Pesticide", true)));
        when(saleRepository.save(any(Sale.class))).thenAnswer(inv -> {
            Sale s = inv.getArgument(0);
            s.setId(10L);
            return s;
        });
        // StockService.allocate throws 400 when picks are empty; here we simulate it.
        doThrow(new ResponseStatusException(org.springframework.http.HttpStatus.BAD_REQUEST,
                "Choisissez le lot d'ou sort \"Pesticide\"."))
                .when(stockService).allocate(any(), anyList());

        assertThatThrownBy(() -> saleService.createSale(
                singleItemRequest(1L, 5L, BigDecimal.ONE, List.of())))
                .isInstanceOfSatisfying(ResponseStatusException.class, e -> {
                    assertThat(e.getStatusCode().value()).isEqualTo(400);
                    assertThat(e.getReason()).contains("Choisissez le lot");
                });
    }

    @Test
    void createSale_stockConflict_isPropagatedFromStockService_as409() {
        when(customerRepository.findById(1L)).thenReturn(Optional.of(customer(1L, "A")));
        when(productRepository.findById(5L)).thenReturn(Optional.of(product(5L, "Pesticide", true)));
        when(saleRepository.save(any(Sale.class))).thenAnswer(inv -> {
            Sale s = inv.getArgument(0);
            s.setId(10L);
            return s;
        });
        doThrow(new ResponseStatusException(org.springframework.http.HttpStatus.CONFLICT,
                "Stock insuffisant dans le lot du 2026-12-01 (1 disponible, 5 demande)."))
                .when(stockService).allocate(any(), anyList());

        assertThatThrownBy(() -> saleService.createSale(
                singleItemRequest(1L, 5L, BigDecimal.valueOf(5),
                        List.of(new SaleRequest.AllocationRequest(7L, BigDecimal.valueOf(5))))))
                .isInstanceOfSatisfying(ResponseStatusException.class, e -> {
                    assertThat(e.getStatusCode().value()).isEqualTo(409);
                    assertThat(e.getReason()).contains("Stock insuffisant");
                });
    }

    // ---- getSaleById / deleteSale ----------------------------------------

    @Test
    void getSaleById_missing_is404_withFrenchMessage() {
        when(saleRepository.findById(42L)).thenReturn(Optional.empty());

        assertThatThrownBy(() -> saleService.getSaleById(42L))
                .isInstanceOfSatisfying(ResponseStatusException.class, e -> {
                    assertThat(e.getStatusCode().value()).isEqualTo(404);
                    assertThat(e.getReason()).contains("Vente introuvable");
                });
    }

    @Test
    void deleteSale_missing_is404_withFrenchMessage() {
        when(saleRepository.findById(42L)).thenReturn(Optional.empty());

        assertThatThrownBy(() -> saleService.deleteSale(42L))
                .isInstanceOfSatisfying(ResponseStatusException.class, e -> {
                    assertThat(e.getStatusCode().value()).isEqualTo(404);
                    assertThat(e.getReason()).contains("Vente introuvable");
                });

        verifyNoInteractions(stockService);
    }

    @Test
    void deleteSale_firstTime_restoresStockAndMarksCancelled() {
        Customer c = customer(1L, "A");
        Sale sale = persistedSale(10L, c);
        when(saleRepository.findById(10L)).thenReturn(Optional.of(sale));

        saleService.deleteSale(10L);

        verify(stockService).restoreSale(sale);
        assertThat(sale.isCancelled()).isTrue();
        verify(saleRepository).save(sale);
    }

    @Test
    void deleteSale_alreadyCancelled_isIdempotent_noStockRestoreAgain() {
        Customer c = customer(1L, "A");
        Sale sale = persistedSale(10L, c);
        sale.setCancelled(true);
        when(saleRepository.findById(10L)).thenReturn(Optional.of(sale));

        saleService.deleteSale(10L);

        verifyNoInteractions(stockService);
        verify(saleRepository, never()).save(any());
    }
}