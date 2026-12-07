package com.aliagri.demo.service;

import com.aliagri.demo.dto.purchasedto.PurchaseRequest;
import com.aliagri.demo.model.Product;
import com.aliagri.demo.model.Provider;
import com.aliagri.demo.model.Purchase;
import com.aliagri.demo.model.PurchaseItem;
import com.aliagri.demo.repository.ProductRepository;
import com.aliagri.demo.repository.ProviderRepository;
import com.aliagri.demo.repository.PurchaseRepository;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.http.HttpStatus;
import org.springframework.web.server.ResponseStatusException;

import java.math.BigDecimal;
import java.util.List;
import java.util.Optional;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.*;

/**
 * Unit test of PurchaseService. No Spring, no database.
 *
 * Locks the user-facing error contract: predictable failures are 4xx with a
 * French message, never a 500. Stock conflicts raised by
 * StockService.cancelReceive
 * (409) must propagate unchanged.
 */
@ExtendWith(MockitoExtension.class)
class PurchaseServiceTest {

    @Mock
    private PurchaseRepository purchaseRepository;

    @Mock
    private ProviderRepository providerRepository;

    @Mock
    private ProductRepository productRepository;

    @Mock
    private StockService stockService;

    @InjectMocks
    private PurchaseService purchaseService;

    // ---- helpers ----------------------------------------------------------

    private static PurchaseRequest singleItemRequest(Long providerId, Long productId) {
        return new PurchaseRequest(providerId,
                List.of(new PurchaseRequest.PurchaseItemRequest(productId, BigDecimal.ONE, BigDecimal.TEN)));
    }

    private static Provider provider(long id, String name) {
        Provider p = new Provider(name, "0600000000");
        p.setId(id);
        return p;
    }

    private static Product product(long id, String name) {
        Product p = new Product(name, "LIC-" + id, null, BigDecimal.ZERO, null);
        p.setId(id);
        p.setActive(true);
        return p;
    }

    // ---- createPurchase: predictable failures -> 4xx --------------------

    @Test
    void createPurchase_missingProvider_is404_withFrenchMessage() {
        when(providerRepository.findById(9L)).thenReturn(Optional.empty());

        assertThatThrownBy(() -> purchaseService.createPurchase(singleItemRequest(9L, 1L)))
                .isInstanceOfSatisfying(ResponseStatusException.class, e -> {
                    assertThat(e.getStatusCode().value()).isEqualTo(404);
                    assertThat(e.getReason()).contains("Fournisseur introuvable");
                });

        verifyNoInteractions(purchaseRepository, stockService);
    }

    @Test
    void createPurchase_missingProduct_is404_withFrenchMessage() {
        when(providerRepository.findById(1L)).thenReturn(Optional.of(provider(1L, "Fournisseur A")));
        when(productRepository.findById(5L)).thenReturn(Optional.empty());

        assertThatThrownBy(() -> purchaseService.createPurchase(singleItemRequest(1L, 5L)))
                .isInstanceOfSatisfying(ResponseStatusException.class, e -> {
                    assertThat(e.getStatusCode().value()).isEqualTo(404);
                    assertThat(e.getReason()).contains("Produit introuvable");
                });

        verify(purchaseRepository, never()).save(any());
        verifyNoInteractions(stockService);
    }

    // ---- createPurchase: happy path -------------------------------------

    @Test
    void createPurchase_valid_receivesAStockLotPerItem() {
        Provider prov = provider(1L, "Fournisseur A");
        Product prod = product(5L, "Pesticide");
        when(providerRepository.findById(1L)).thenReturn(Optional.of(prov));
        when(productRepository.findById(5L)).thenReturn(Optional.of(prod));
        when(purchaseRepository.save(any(Purchase.class))).thenAnswer(inv -> {
            Purchase p = inv.getArgument(0);
            p.setId(100L);
            // simulate the JPA-generated item id
            for (PurchaseItem item : p.getItems()) {
                item.setId(500L);
            }
            return p;
        });

        purchaseService.createPurchase(singleItemRequest(1L, 5L));

        verify(stockService).receive(any(PurchaseItem.class));
        verify(purchaseRepository).save(any(Purchase.class));
    }

    // ---- deletePurchase --------------------------------------------------

    @Test
    void deletePurchase_missing_is404_withFrenchMessage() {
        when(purchaseRepository.findById(42L)).thenReturn(Optional.empty());

        assertThatThrownBy(() -> purchaseService.deletePurchase(42L))
                .isInstanceOfSatisfying(ResponseStatusException.class, e -> {
                    assertThat(e.getStatusCode().value()).isEqualTo(404);
                    assertThat(e.getReason()).contains("Achat introuvable");
                });

        verifyNoInteractions(stockService);
    }

    @Test
    void deletePurchase_existing_cancelsEachItemThenDeletes() {
        Provider prov = provider(1L, "Fournisseur A");
        Purchase purchase = new Purchase(prov);
        purchase.setId(100L);
        PurchaseItem item1 = new PurchaseItem(product(5L, "P1"), BigDecimal.ONE, BigDecimal.TEN);
        item1.setId(500L);
        PurchaseItem item2 = new PurchaseItem(product(6L, "P2"), BigDecimal.ONE, BigDecimal.TEN);
        item2.setId(501L);
        purchase.addItem(item1);
        purchase.addItem(item2);
        when(purchaseRepository.findById(100L)).thenReturn(Optional.of(purchase));

        purchaseService.deletePurchase(100L);

        verify(stockService).cancelReceive(item1);
        verify(stockService).cancelReceive(item2);
        verify(purchaseRepository).delete(purchase);
    }

    @Test
    void deletePurchase_consumedLotConflict_propagates409_andDoesNotDeleteThePurchase() {
        Provider prov = provider(1L, "Fournisseur A");
        Purchase purchase = new Purchase(prov);
        purchase.setId(100L);
        PurchaseItem item = new PurchaseItem(product(5L, "P1"), BigDecimal.ONE, BigDecimal.TEN);
        item.setId(500L);
        purchase.addItem(item);
        when(purchaseRepository.findById(100L)).thenReturn(Optional.of(purchase));
        doThrow(new ResponseStatusException(HttpStatus.CONFLICT,
                "Ce lot est déjà entamé par des ventes : l'achat ne peut plus être annulé."))
                .when(stockService).cancelReceive(item);

        assertThatThrownBy(() -> purchaseService.deletePurchase(100L))
                .isInstanceOfSatisfying(ResponseStatusException.class, e -> {
                    assertThat(e.getStatusCode().value()).isEqualTo(409);
                    assertThat(e.getReason()).contains("déjà entamé");
                });

        verify(purchaseRepository, never()).delete(any());
    }
}