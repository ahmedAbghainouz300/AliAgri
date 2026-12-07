package com.aliagri.demo.dto.providerdto;

import jakarta.validation.constraints.NotBlank;

public record ProviderRequest(
        @NotBlank(message = "Le nom du fournisseur est obligatoire.") String name,
        String phone) {
}