package com.aliagri.demo.dto.validation;

import com.aliagri.demo.dto.customerdto.CustomerRequest;
import com.aliagri.demo.dto.productdto.ProductRequest;
import com.aliagri.demo.dto.providerdto.ProviderRequest;
import com.aliagri.demo.dto.purchasedto.PurchaseRequest;
import jakarta.validation.Validation;
import jakarta.validation.Validator;
import jakarta.validation.ValidatorFactory;
import org.junit.jupiter.api.AfterAll;
import org.junit.jupiter.api.BeforeAll;
import org.junit.jupiter.api.Test;

import java.math.BigDecimal;
import java.util.List;

import static org.assertj.core.api.Assertions.assertThat;

class OtherRequestsValidationTest {

    private static ValidatorFactory factory;
    private static Validator validator;

    @BeforeAll
    static void init() {
        factory = Validation.buildDefaultValidatorFactory();
        validator = factory.getValidator();
    }

    @AfterAll
    static void close() {
        factory.close();
    }

    @Test
    void customer_blankName_isViolation() {
        assertThat(validator.validate(new CustomerRequest("   ", "CIN", "Addr"))).isNotEmpty();
    }

    @Test
    void customer_valid_hasNoViolations() {
        assertThat(validator.validate(new CustomerRequest("Ali", "CIN", "Addr"))).isEmpty();
    }

    @Test
    void provider_blankName_isViolation() {
        assertThat(validator.validate(new ProviderRequest("", "0600000000"))).isNotEmpty();
    }

    @Test
    void product_blankName_isViolation() {
        assertThat(validator.validate(new ProductRequest("  ", "LIC", 1L, BigDecimal.ZERO, 2L))).isNotEmpty();
    }

    @Test
    void product_nullUnit_isViolation() {
        assertThat(validator.validate(new ProductRequest("P", "LIC", null, BigDecimal.ZERO, 2L))).isNotEmpty();
    }

    @Test
    void product_nullCategory_isViolation() {
        assertThat(validator.validate(new ProductRequest("P", "LIC", 1L, BigDecimal.ZERO, null))).isNotEmpty();
    }

    @Test
    void product_negativeStock_isViolation() {
        assertThat(validator.validate(new ProductRequest("P", "LIC", 1L, BigDecimal.valueOf(-1), 2L))).isNotEmpty();
    }

    @Test
    void product_nullStock_isAllowed() {
        assertThat(validator.validate(new ProductRequest("P", "LIC", 1L, null, 2L))).isEmpty();
    }

    @Test
    void purchase_zeroQuantity_isViolation() {
        var item = new PurchaseRequest.PurchaseItemRequest(1L, BigDecimal.ZERO, BigDecimal.TEN);
        assertThat(validator.validate(new PurchaseRequest(1L, List.of(item)))).isNotEmpty();
    }

    @Test
    void purchase_valid_hasNoViolations() {
        var item = new PurchaseRequest.PurchaseItemRequest(1L, BigDecimal.ONE, BigDecimal.ZERO);
        assertThat(validator.validate(new PurchaseRequest(1L, List.of(item)))).isEmpty();
    }
}