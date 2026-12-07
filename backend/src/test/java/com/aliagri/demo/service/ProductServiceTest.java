package com.aliagri.demo.service;

import com.aliagri.demo.dto.productdto.ProductRequest;
import com.aliagri.demo.model.Category;
import com.aliagri.demo.model.Product;
import com.aliagri.demo.model.Unit;
import com.aliagri.demo.repository.CategoryRepository;
import com.aliagri.demo.repository.ProductRepository;
import com.aliagri.demo.repository.UnitRepository;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.web.server.ResponseStatusException;

import java.math.BigDecimal;
import java.util.Optional;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.*;

@ExtendWith(MockitoExtension.class)
class ProductServiceTest {

    @Mock
    private ProductRepository productRepository;
    @Mock
    private CategoryRepository categoryRepository;
    @Mock
    private UnitRepository unitRepository;
    @Mock
    private StockService stockService;

    @InjectMocks
    private ProductService productService;

    private static Unit unit(long id) {
        Unit u = new Unit("kg");
        u.setId(id);
        return u;
    }

    private static Category category(long id) {
        Category c = new Category("Pesticide");
        c.setId(id);
        return c;
    }

    @Test
    void getById_missing_is404_withFrenchMessage() {
        when(productRepository.findById(42L)).thenReturn(Optional.empty());

        assertThatThrownBy(() -> productService.getById(42L))
                .isInstanceOfSatisfying(ResponseStatusException.class, e -> {
                    assertThat(e.getStatusCode().value()).isEqualTo(404);
                    assertThat(e.getReason()).contains("Produit introuvable");
                });
    }

    @Test
    void create_missingUnit_is404_andDoesNotSaveOrTouchStock() {
        when(unitRepository.findById(1L)).thenReturn(Optional.empty());

        assertThatThrownBy(() -> productService.create(
                new ProductRequest("P", "LIC", 1L, BigDecimal.ONE, 2L)))
                .isInstanceOfSatisfying(ResponseStatusException.class, e -> {
                    assertThat(e.getStatusCode().value()).isEqualTo(404);
                    assertThat(e.getReason()).contains("Unité introuvable");
                });

        verify(productRepository, never()).save(any());
        verifyNoInteractions(stockService);
    }

    @Test
    void create_missingCategory_is404_andDoesNotSaveOrTouchStock() {
        when(unitRepository.findById(1L)).thenReturn(Optional.of(unit(1L)));
        when(categoryRepository.findById(2L)).thenReturn(Optional.empty());

        assertThatThrownBy(() -> productService.create(
                new ProductRequest("P", "LIC", 1L, BigDecimal.ONE, 2L)))
                .isInstanceOfSatisfying(ResponseStatusException.class, e -> {
                    assertThat(e.getStatusCode().value()).isEqualTo(404);
                    assertThat(e.getReason()).contains("Catégorie introuvable");
                });

        verify(productRepository, never()).save(any());
        verifyNoInteractions(stockService);
    }

    @Test
    void create_valid_seedsOpeningStockForTheInitialQuantity() {
        when(unitRepository.findById(1L)).thenReturn(Optional.of(unit(1L)));
        when(categoryRepository.findById(2L)).thenReturn(Optional.of(category(2L)));
        when(productRepository.save(any(Product.class))).thenAnswer(inv -> {
            Product p = inv.getArgument(0);
            p.setId(10L);
            return p;
        });

        productService.create(new ProductRequest("P", "LIC", 1L, BigDecimal.valueOf(5), 2L));

        verify(stockService).openingStock(any(Product.class), eq(BigDecimal.valueOf(5)));
    }

    @Test
    void update_missingProduct_is404_andDoesNotSave() {
        when(productRepository.findById(42L)).thenReturn(Optional.empty());

        assertThatThrownBy(() -> productService.update(42L,
                new ProductRequest("P", "LIC", 1L, BigDecimal.ZERO, 2L)))
                .isInstanceOfSatisfying(ResponseStatusException.class,
                        e -> assertThat(e.getStatusCode().value()).isEqualTo(404));

        verify(productRepository, never()).save(any());
    }

    @Test
    void delete_isSoftDelete_setsActiveFalseAndSaves() {
        Product p = new Product("P", "LIC", null, BigDecimal.ONE, null);
        p.setId(42L);
        p.setActive(true);
        when(productRepository.findById(42L)).thenReturn(Optional.of(p));

        productService.delete(42L);

        assertThat(p.isActive()).isFalse();
        verify(productRepository).save(p);
        verify(productRepository, never()).delete(any());
    }

    @Test
    void delete_missing_is404() {
        when(productRepository.findById(42L)).thenReturn(Optional.empty());

        assertThatThrownBy(() -> productService.delete(42L))
                .isInstanceOfSatisfying(ResponseStatusException.class,
                        e -> assertThat(e.getStatusCode().value()).isEqualTo(404));
    }
}