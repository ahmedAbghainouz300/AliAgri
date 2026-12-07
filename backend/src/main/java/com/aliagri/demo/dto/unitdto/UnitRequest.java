package com.aliagri.demo.dto.unitdto;

import jakarta.validation.constraints.NotBlank;

public record UnitRequest(
        @NotBlank(message = "Le nom de l'unité est obligatoire.") String name) {
}