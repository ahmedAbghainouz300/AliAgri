package com.aliagri.demo.dto.categorydto;

import jakarta.validation.constraints.NotBlank;

public record CategoryRequest(
        @NotBlank(message = "Le nom de la catégorie est obligatoire.") String name,
        String description) {
}