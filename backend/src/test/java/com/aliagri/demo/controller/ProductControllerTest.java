package com.aliagri.demo.controller;

import com.aliagri.demo.config.exceptions.BusinessExceptionHandler;
import com.aliagri.demo.config.exceptions.ValidationExceptionHandler;
import com.aliagri.demo.dto.productdto.ProductRequest;
import com.aliagri.demo.dto.productdto.ProductResponse;
import com.aliagri.demo.service.ProductService;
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
import java.time.Instant;
import java.util.List;

import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.*;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.delete;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.*;

@ExtendWith(MockitoExtension.class)
class ProductControllerTest {

    @Mock
    private ProductService productService;

    private MockMvc mvc;

    @BeforeEach
    void setUp() {
        mvc = MockMvcBuilders
                .standaloneSetup(new ProductController(productService))
                .setControllerAdvice(new ValidationExceptionHandler(), new BusinessExceptionHandler())
                .build();
    }

    private static final String VALID_BODY = """
            {"name":"Pesticide","licenseNumber":"LIC","unitId":1,"stockQuantity":5,"categoryId":2}
            """;

    private static ProductResponse sampleResponse() {
        return new ProductResponse(42L, "Pesticide", "LIC", 1L, "kg",
                BigDecimal.valueOf(5), 2L, "Pesticide", Instant.now());
    }

    @Test
    void create_blankName_is400_withFieldsMap() throws Exception {
        mvc.perform(post("/api/products")
                .contentType(MediaType.APPLICATION_JSON)
                .content("{\"name\":\"  \",\"unitId\":1,\"stockQuantity\":5,\"categoryId\":2}"))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.fields.name").value("Le nom du produit est obligatoire."));

        verifyNoInteractions(productService);
    }

    @Test
    void create_nullUnit_is400() throws Exception {
        mvc.perform(post("/api/products")
                .contentType(MediaType.APPLICATION_JSON)
                .content("{\"name\":\"P\",\"stockQuantity\":5,\"categoryId\":2}"))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.fields.unitId").value("L'unité est obligatoire."));
    }

    @Test
    void create_negativeStock_is400() throws Exception {
        mvc.perform(post("/api/products")
                .contentType(MediaType.APPLICATION_JSON)
                .content("{\"name\":\"P\",\"unitId\":1,\"stockQuantity\":-5,\"categoryId\":2}"))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.fields.stockQuantity")
                        .value("Le stock initial ne peut pas être négatif."));
    }

    @Test
    void create_serviceThrows404_is404_withMessage() throws Exception {
        when(productService.create(any(ProductRequest.class)))
                .thenThrow(new ResponseStatusException(HttpStatus.NOT_FOUND, "Unité introuvable."));

        mvc.perform(post("/api/products")
                .contentType(MediaType.APPLICATION_JSON)
                .content(VALID_BODY))
                .andExpect(status().isNotFound())
                .andExpect(jsonPath("$.message").value("Unité introuvable."));
    }

    @Test
    void create_validBody_returns201() throws Exception {
        when(productService.create(any(ProductRequest.class))).thenReturn(sampleResponse());

        mvc.perform(post("/api/products")
                .contentType(MediaType.APPLICATION_JSON)
                .content(VALID_BODY))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.id").value(42))
                .andExpect(jsonPath("$.name").value("Pesticide"));
    }

    @Test
    void update_blankName_is400_provesValidOnUpdate() throws Exception {
        mvc.perform(put("/api/products/42")
                .contentType(MediaType.APPLICATION_JSON)
                .content("{\"name\":\"\",\"unitId\":1,\"stockQuantity\":0,\"categoryId\":2}"))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.fields.name").value("Le nom du produit est obligatoire."));

        verifyNoInteractions(productService);
    }

    @Test
    void update_missing_is404_withMessage() throws Exception {
        when(productService.update(eq(42L), any(ProductRequest.class)))
                .thenThrow(new ResponseStatusException(HttpStatus.NOT_FOUND, "Produit introuvable."));

        mvc.perform(put("/api/products/42")
                .contentType(MediaType.APPLICATION_JSON)
                .content(VALID_BODY))
                .andExpect(status().isNotFound())
                .andExpect(jsonPath("$.message").value("Produit introuvable."));
    }

    @Test
    void getById_missing_is404_withMessage() throws Exception {
        when(productService.getById(42L))
                .thenThrow(new ResponseStatusException(HttpStatus.NOT_FOUND, "Produit introuvable."));

        mvc.perform(get("/api/products/42"))
                .andExpect(status().isNotFound())
                .andExpect(jsonPath("$.message").value("Produit introuvable."));
    }

    @Test
    void delete_existing_returns204() throws Exception {
        mvc.perform(delete("/api/products/42"))
                .andExpect(status().isNoContent());

        verify(productService).delete(42L);
    }

    @Test
    void getAll_returns200() throws Exception {
        when(productService.getAll()).thenReturn(List.of(sampleResponse()));

        mvc.perform(get("/api/products"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.length()").value(1));
    }
}