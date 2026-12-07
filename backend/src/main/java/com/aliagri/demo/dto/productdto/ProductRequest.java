package com.aliagri.demo.dto.productdto;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.PositiveOrZero;

import java.math.BigDecimal;

public record ProductRequest(
                @NotBlank(message = "Le nom du produit est obligatoire.") String name,

                String licenseNumber,

                @NotNull(message = "L'unité est obligatoire.") Long unitId,

                @PositiveOrZero(message = "Le stock initial ne peut pas être négatif.") BigDecimal stockQuantity,

                @NotNull(message = "La catégorie est obligatoire.") Long categoryId) {
}