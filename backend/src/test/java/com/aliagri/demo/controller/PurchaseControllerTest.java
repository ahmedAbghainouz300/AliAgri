package com.aliagri.demo.controller;

import com.aliagri.demo.config.exceptions.BusinessExceptionHandler;
import com.aliagri.demo.config.exceptions.ValidationExceptionHandler;
import com.aliagri.demo.dto.providerdto.ProviderResponse;
import com.aliagri.demo.dto.purchasedto.PurchaseResponse;
import com.aliagri.demo.service.PurchaseService;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.setup.MockMvcBuilders;
import org.springframework.web.server.ResponseStatusException;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.time.Instant;
import java.util.List;

import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.*;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.delete;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.*;

@ExtendWith(MockitoExtension.class)
class PurchaseControllerTest {

    @Mock
    private PurchaseService purchaseService;

    private MockMvc mvc;

    @BeforeEach
    void setUp() {
        mvc = MockMvcBuilders
                .standaloneSetup(new PurchaseController(purchaseService))
                .setControllerAdvice(new ValidationExceptionHandler(), new BusinessExceptionHandler())
                .build();
    }

    private static final String VALID_BODY = """
            {"providerId":1,
             "items":[{"productId":5,"quantity":2,"price":10}]}
            """;

    private static PurchaseResponse sampleResponse() {
        ProviderResponse provider = new ProviderResponse(1L, "Fournisseur A", "06", Instant.now());
        PurchaseResponse.PurchaseItemDto item = new PurchaseResponse.PurchaseItemDto(
                100L, "Pesticide", "LIC", BigDecimal.valueOf(2), BigDecimal.TEN);
        return new PurchaseResponse(42L, LocalDate.of(2026, 12, 7),
                BigDecimal.valueOf(20), provider, List.of(item));
    }

    @Test
    void create_missingProviderId_is400_withFieldsMap() throws Exception {
        mvc.perform(post("/api/purchases")
                .contentType(MediaType.APPLICATION_JSON)
                .content("{\"items\":[{\"productId\":5,\"quantity\":2,\"price\":10}]}"))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.message").value("Certains champs sont invalides."))
                .andExpect(jsonPath("$.fields.providerId").value("Le fournisseur est obligatoire."));

        verifyNoInteractions(purchaseService);
    }

    @Test
    void create_zeroQuantity_is400_withNestedFieldError() throws Exception {
        mvc.perform(post("/api/purchases")
                .contentType(MediaType.APPLICATION_JSON)
                .content("{\"providerId\":1,\"items\":[{\"productId\":5,\"quantity\":0,\"price\":10}]}"))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.fields['items[0].quantity']")
                        .value("La quantité doit être supérieure à zéro."));

        verifyNoInteractions(purchaseService);
    }

    @Test
    void create_negativePrice_is400_withNestedFieldError() throws Exception {
        mvc.perform(post("/api/purchases")
                .contentType(MediaType.APPLICATION_JSON)
                .content("{\"providerId\":1,\"items\":[{\"productId\":5,\"quantity\":2,\"price\":-1}]}"))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.fields['items[0].price']")
                        .value("Le prix doit être positif ou nul."));

        verifyNoInteractions(purchaseService);
    }

    @Test
    void create_serviceThrows404_is404_withMessage() throws Exception {
        when(purchaseService.createPurchase(any()))
                .thenThrow(new ResponseStatusException(HttpStatus.NOT_FOUND, "Fournisseur introuvable."));

        mvc.perform(post("/api/purchases")
                .contentType(MediaType.APPLICATION_JSON)
                .content(VALID_BODY))
                .andExpect(status().isNotFound())
                .andExpect(jsonPath("$.message").value("Fournisseur introuvable."));
    }

    @Test
    void create_serviceThrows409_is409_withMessage() throws Exception {
        when(purchaseService.createPurchase(any()))
                .thenThrow(new ResponseStatusException(HttpStatus.CONFLICT,
                        "Ce lot est déjà entamé par des ventes : l'achat ne peut plus être annulé."));

        mvc.perform(post("/api/purchases")
                .contentType(MediaType.APPLICATION_JSON)
                .content(VALID_BODY))
                .andExpect(status().isConflict())
                .andExpect(jsonPath("$.message").value(
                        "Ce lot est déjà entamé par des ventes : l'achat ne peut plus être annulé."));
    }

    @Test
    void create_validBody_returns201_withResponseBody() throws Exception {
        when(purchaseService.createPurchase(any())).thenReturn(sampleResponse());

        mvc.perform(post("/api/purchases")
                .contentType(MediaType.APPLICATION_JSON)
                .content(VALID_BODY))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.id").value(42))
                .andExpect(jsonPath("$.provider.name").value("Fournisseur A"));
    }

    @Test
    void delete_missing_is404_withMessage() throws Exception {
        doThrow(new ResponseStatusException(HttpStatus.NOT_FOUND, "Achat introuvable."))
                .when(purchaseService).deletePurchase(42L);

        mvc.perform(delete("/api/purchases/42"))
                .andExpect(status().isNotFound())
                .andExpect(jsonPath("$.message").value("Achat introuvable."));
    }

    @Test
    void delete_existing_returns204() throws Exception {
        mvc.perform(delete("/api/purchases/42"))
                .andExpect(status().isNoContent());

        verify(purchaseService).deletePurchase(42L);
    }

    @Test
    void getAll_returns200_array() throws Exception {
        when(purchaseService.getAllPurchases()).thenReturn(List.of(sampleResponse()));

        mvc.perform(get("/api/purchases"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.length()").value(1));
    }
}