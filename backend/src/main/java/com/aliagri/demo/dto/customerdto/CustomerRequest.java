package com.aliagri.demo.dto.customerdto;

import jakarta.validation.constraints.NotBlank;

public record CustomerRequest(
        @NotBlank(message = "Le nom du client est obligatoire.") String name,
        String idCardNumber,
        String address) {
}