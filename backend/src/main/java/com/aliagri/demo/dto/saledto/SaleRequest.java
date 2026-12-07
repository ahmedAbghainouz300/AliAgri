package com.aliagri.demo.dto.saledto;

import jakarta.validation.Valid;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Positive;
import jakarta.validation.constraints.PositiveOrZero;

import java.math.BigDecimal;
import java.util.List;

public record SaleRequest(
                @NotNull(message = "Le client est obligatoire.") Long customerId,

                @NotNull(message = "La vente doit contenir au moins une ligne.") List<@Valid SaleItemRequest> items) {
        public record SaleItemRequest(
                        @NotNull(message = "Le produit est obligatoire.") Long productId,

                        @NotNull(message = "La quantité est obligatoire.") @Positive(message = "La quantité doit être supérieure à zéro.") BigDecimal quantity,

                        @NotNull(message = "Le prix est obligatoire.") @PositiveOrZero(message = "Le prix doit être positif ou nul.") BigDecimal price,

                        @NotNull(message = "Les affectations de lot sont obligatoires (peuvent être vides).") List<@Valid AllocationRequest> allocations) {
        }

        public record AllocationRequest(
                        @NotNull(message = "Le lot est obligatoire dans une affectation.") Long lotId,

                        @NotNull(message = "La quantité du lot est obligatoire.") @Positive(message = "La quantité du lot doit être supérieure à zéro.") BigDecimal quantity) {
        }
}