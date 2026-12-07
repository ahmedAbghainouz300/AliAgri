package com.aliagri.demo.controller;

import com.aliagri.demo.config.exceptions.BusinessExceptionHandler;
import com.aliagri.demo.config.exceptions.ValidationExceptionHandler;
import com.aliagri.demo.dto.providerdto.ProviderRequest;
import com.aliagri.demo.dto.providerdto.ProviderResponse;
import com.aliagri.demo.service.ProviderService;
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
class ProviderControllerTest {

    @Mock
    private ProviderService providerService;

    private MockMvc mvc;

    @BeforeEach
    void setUp() {
        mvc = MockMvcBuilders
                .standaloneSetup(new ProviderController(providerService))
                .setControllerAdvice(new ValidationExceptionHandler(), new BusinessExceptionHandler())
                .build();
    }

    private static final String VALID_BODY = """
            {"name":"Fournisseur A","phone":"0600000000"}
            """;

    private static ProviderResponse sampleResponse() {
        return new ProviderResponse(42L, "Fournisseur A", "0600000000", Instant.now());
    }

    @Test
    void create_blankName_is400_withFieldsMap() throws Exception {
        mvc.perform(post("/api/providers")
                .contentType(MediaType.APPLICATION_JSON)
                .content("{\"name\":\"\",\"phone\":\"06\"}"))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.fields.name").value("Le nom du fournisseur est obligatoire."));

        verifyNoInteractions(providerService);
    }

    @Test
    void create_validBody_returns201() throws Exception {
        when(providerService.create(any(ProviderRequest.class))).thenReturn(sampleResponse());

        mvc.perform(post("/api/providers")
                .contentType(MediaType.APPLICATION_JSON)
                .content(VALID_BODY))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.id").value(42))
                .andExpect(jsonPath("$.name").value("Fournisseur A"));
    }

    @Test
    void update_blankName_is400_provesValidOnUpdate() throws Exception {
        mvc.perform(put("/api/providers/42")
                .contentType(MediaType.APPLICATION_JSON)
                .content("{\"name\":\"  \",\"phone\":\"06\"}"))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.fields.name").value("Le nom du fournisseur est obligatoire."));

        verifyNoInteractions(providerService);
    }

    @Test
    void update_missing_is404_withMessage() throws Exception {
        when(providerService.update(eq(42L), any(ProviderRequest.class)))
                .thenThrow(new ResponseStatusException(HttpStatus.NOT_FOUND, "Fournisseur introuvable."));

        mvc.perform(put("/api/providers/42")
                .contentType(MediaType.APPLICATION_JSON)
                .content(VALID_BODY))
                .andExpect(status().isNotFound())
                .andExpect(jsonPath("$.message").value("Fournisseur introuvable."));
    }

    @Test
    void getById_missing_is404_withMessage() throws Exception {
        when(providerService.getById(42L))
                .thenThrow(new ResponseStatusException(HttpStatus.NOT_FOUND, "Fournisseur introuvable."));

        mvc.perform(get("/api/providers/42"))
                .andExpect(status().isNotFound())
                .andExpect(jsonPath("$.message").value("Fournisseur introuvable."));
    }

    @Test
    void delete_missing_is404_withMessage() throws Exception {
        doThrow(new ResponseStatusException(HttpStatus.NOT_FOUND, "Fournisseur introuvable."))
                .when(providerService).delete(42L);

        mvc.perform(delete("/api/providers/42"))
                .andExpect(status().isNotFound())
                .andExpect(jsonPath("$.message").value("Fournisseur introuvable."));
    }

    @Test
    void delete_existing_returns204() throws Exception {
        mvc.perform(delete("/api/providers/42"))
                .andExpect(status().isNoContent());

        verify(providerService).delete(42L);
    }

    @Test
    void getAll_returns200() throws Exception {
        when(providerService.getAll()).thenReturn(List.of(sampleResponse()));

        mvc.perform(get("/api/providers"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.length()").value(1));
    }
}