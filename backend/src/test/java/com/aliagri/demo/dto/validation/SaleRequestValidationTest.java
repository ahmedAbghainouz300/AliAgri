package com.aliagri.demo.dto.validation;

import com.aliagri.demo.dto.saledto.SaleRequest;
import jakarta.validation.ConstraintViolation;
import jakarta.validation.Validation;
import jakarta.validation.Validator;
import jakarta.validation.ValidatorFactory;
import org.junit.jupiter.api.AfterAll;
import org.junit.jupiter.api.BeforeAll;
import org.junit.jupiter.api.Test;

import java.math.BigDecimal;
import java.util.List;
import java.util.Set;

import static org.assertj.core.api.Assertions.assertThat;

class SaleRequestValidationTest {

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

    private static SaleRequest.SaleItemRequest validItem() {
        return new SaleRequest.SaleItemRequest(
                1L, BigDecimal.ONE, BigDecimal.TEN,
                List.of(new SaleRequest.AllocationRequest(10L, BigDecimal.ONE)));
    }

    @Test
    void validRequest_hasNoViolations() {
        assertThat(validator.validate(new SaleRequest(1L, List.of(validItem())))).isEmpty();
    }

    @Test
    void nullCustomerId_isViolation() {
        Set<ConstraintViolation<SaleRequest>> v = validator.validate(new SaleRequest(null, List.of(validItem())));
        assertThat(v).anyMatch(x -> x.getPropertyPath().toString().equals("customerId"));
    }

    @Test
    void nullItems_isViolation() {
        assertThat(validator.validate(new SaleRequest(1L, null)))
                .anyMatch(x -> x.getPropertyPath().toString().equals("items"));
    }

    @Test
    void emptyItems_isAllowed() {
        assertThat(validator.validate(new SaleRequest(1L, List.of()))).isEmpty();
    }

    @Test
    void zeroQuantity_isViolation() {
        var item = new SaleRequest.SaleItemRequest(1L, BigDecimal.ZERO, BigDecimal.TEN, List.of());
        assertThat(validator.validate(new SaleRequest(1L, List.of(item))))
                .anyMatch(x -> x.getMessage().contains("supérieure à zéro"));
    }

    @Test
    void negativeQuantity_isViolation() {
        var item = new SaleRequest.SaleItemRequest(1L, BigDecimal.valueOf(-2), BigDecimal.TEN, List.of());
        assertThat(validator.validate(new SaleRequest(1L, List.of(item)))).isNotEmpty();
    }

    @Test
    void nullPrice_isViolation() {
        var item = new SaleRequest.SaleItemRequest(1L, BigDecimal.ONE, null, List.of());
        assertThat(validator.validate(new SaleRequest(1L, List.of(item))))
                .anyMatch(x -> x.getMessage().contains("prix"));
    }

    @Test
    void zeroPrice_isAllowed() {
        var item = new SaleRequest.SaleItemRequest(1L, BigDecimal.ONE, BigDecimal.ZERO, List.of());
        assertThat(validator.validate(new SaleRequest(1L, List.of(item)))).isEmpty();
    }

    @Test
    void negativePrice_isViolation() {
        var item = new SaleRequest.SaleItemRequest(1L, BigDecimal.ONE, BigDecimal.valueOf(-1), List.of());
        assertThat(validator.validate(new SaleRequest(1L, List.of(item)))).isNotEmpty();
    }

    @Test
    void nullAllocations_isViolation() {
        var item = new SaleRequest.SaleItemRequest(1L, BigDecimal.ONE, BigDecimal.TEN, null);
        assertThat(validator.validate(new SaleRequest(1L, List.of(item))))
                .anyMatch(x -> x.getPropertyPath().toString().contains("allocations"));
    }

    @Test
    void emptyAllocations_isAllowed() {
        var item = new SaleRequest.SaleItemRequest(1L, BigDecimal.ONE, BigDecimal.TEN, List.of());
        assertThat(validator.validate(new SaleRequest(1L, List.of(item)))).isEmpty();
    }

    @Test
    void nullLotIdInAllocation_isViolation() {
        var alloc = new SaleRequest.AllocationRequest(null, BigDecimal.ONE);
        var item = new SaleRequest.SaleItemRequest(1L, BigDecimal.ONE, BigDecimal.TEN, List.of(alloc));
        assertThat(validator.validate(new SaleRequest(1L, List.of(item))))
                .anyMatch(x -> x.getPropertyPath().toString().contains("lotId"));
    }
}