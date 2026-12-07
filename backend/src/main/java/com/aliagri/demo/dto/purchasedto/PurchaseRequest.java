package com.aliagri.demo.dto.purchasedto;

import jakarta.validation.Valid;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Positive;
import jakarta.validation.constraints.PositiveOrZero;

import java.math.BigDecimal;
import java.util.List;

public record PurchaseRequest(
                @NotNull(message = "Le fournisseur est obligatoire.") Long providerId,

                @NotNull(message = "L'achat doit contenir au moins une ligne.") List<@Valid PurchaseItemRequest> items) {
        public record PurchaseItemRequest(
                        @NotNull(message = "Le produit est obligatoire.") Long productId,

                        @NotNull(message = "La quantité est obligatoire.") @Positive(message = "La quantité doit être supérieure à zéro.") BigDecimal quantity,

                        @NotNull(message = "Le prix est obligatoire.") @PositiveOrZero(message = "Le prix doit être positif ou nul.") BigDecimal price) {
        }
}