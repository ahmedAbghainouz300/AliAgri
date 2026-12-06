package com.aliagri.demo.service.report;

import java.math.BigDecimal;
import java.time.LocalDate;

/**
 * One printed line of the ONSSA register: a sale on the left, a purchase on the
 * right.
 * Either side can be null. Plain data (no JPA entities), so exporters never
 * touch the database.
 */
public record RegistreLine(SaleEntry sale, PurchaseEntry purchase) {

    public record SaleEntry(
            String buyerIdCard,
            String buyerName,
            BigDecimal quantity,
            String unit,
            String licenseNumber,
            String productName,
            LocalDate date) {

        public String quantityLabel() {
            return RegistreLine.quantityLabel(quantity, unit);
        }
    }

    public record PurchaseEntry(
            String sellerName,
            BigDecimal quantity,
            String unit,
            String licenseNumber,
            String productName,
            LocalDate date) {

        public String quantityLabel() {
            return RegistreLine.quantityLabel(quantity, unit);
        }
    }

    static String quantityLabel(BigDecimal quantity, String unit) {
        String q = quantity == null ? "" : quantity.toPlainString();
        String u = unit == null ? "" : unit;
        return (q + " " + u).trim();
    }
}