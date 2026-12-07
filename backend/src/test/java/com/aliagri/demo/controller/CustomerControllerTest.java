package com.aliagri.demo.controller;

import com.aliagri.demo.config.exceptions.BusinessExceptionHandler;
import com.aliagri.demo.config.exceptions.ValidationExceptionHandler;
import com.aliagri.demo.dto.customerdto.CustomerRequest;
import com.aliagri.demo.dto.customerdto.CustomerResponse;
import com.aliagri.demo.service.CustomerService;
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
class CustomerControllerTest {

    @Mock
    private CustomerService customerService;

    private MockMvc mvc;

    @BeforeEach
    void setUp() {
        mvc = MockMvcBuilders
                .standaloneSetup(new CustomerController(customerService))
                .setControllerAdvice(new ValidationExceptionHandler(), new BusinessExceptionHandler())
                .build();
    }

    private static final String VALID_BODY = """
            {"name":"Ali","idCardNumber":"CIN1","address":"Addr"}
            """;

    private static CustomerResponse sampleResponse() {
        return new CustomerResponse(42L, "Ali", "CIN1", "Addr");
    }

    @Test
    void create_blankName_is400_withFieldsMap() throws Exception {
        mvc.perform(post("/api/customers")
                .contentType(MediaType.APPLICATION_JSON)
                .content("{\"name\":\"   \",\"idCardNumber\":\"CIN1\",\"address\":\"Addr\"}"))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.fields.name").value("Le nom du client est obligatoire."));

        verifyNoInteractions(customerService);
    }

    @Test
    void create_validBody_returns201() throws Exception {
        when(customerService.create(any(CustomerRequest.class))).thenReturn(sampleResponse());

        mvc.perform(post("/api/customers")
                .contentType(MediaType.APPLICATION_JSON)
                .content(VALID_BODY))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.id").value(42))
                .andExpect(jsonPath("$.name").value("Ali"));
    }

    @Test
    void update_blankName_is400_provesValidOnUpdate() throws Exception {
        mvc.perform(put("/api/customers/42")
                .contentType(MediaType.APPLICATION_JSON)
                .content("{\"name\":\"\",\"idCardNumber\":\"CIN1\",\"address\":\"Addr\"}"))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.fields.name").value("Le nom du client est obligatoire."));

        verifyNoInteractions(customerService);
    }

    @Test
    void update_missing_is404_withMessage() throws Exception {
        when(customerService.update(eq(42L), any(CustomerRequest.class)))
                .thenThrow(new ResponseStatusException(HttpStatus.NOT_FOUND, "Client introuvable."));

        mvc.perform(put("/api/customers/42")
                .contentType(MediaType.APPLICATION_JSON)
                .content(VALID_BODY))
                .andExpect(status().isNotFound())
                .andExpect(jsonPath("$.message").value("Client introuvable."));
    }

    @Test
    void getById_missing_is404_withMessage() throws Exception {
        when(customerService.getById(42L))
                .thenThrow(new ResponseStatusException(HttpStatus.NOT_FOUND, "Client introuvable."));

        mvc.perform(get("/api/customers/42"))
                .andExpect(status().isNotFound())
                .andExpect(jsonPath("$.message").value("Client introuvable."));
    }

    @Test
    void delete_missing_is404_withMessage() throws Exception {
        doThrow(new ResponseStatusException(HttpStatus.NOT_FOUND, "Client introuvable."))
                .when(customerService).delete(42L);

        mvc.perform(delete("/api/customers/42"))
                .andExpect(status().isNotFound())
                .andExpect(jsonPath("$.message").value("Client introuvable."));
    }

    @Test
    void delete_existing_returns204() throws Exception {
        mvc.perform(delete("/api/customers/42"))
                .andExpect(status().isNoContent());

        verify(customerService).delete(42L);
    }

    @Test
    void getAll_returns200() throws Exception {
        when(customerService.getAll()).thenReturn(List.of(sampleResponse()));

        mvc.perform(get("/api/customers"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.length()").value(1));
    }
}