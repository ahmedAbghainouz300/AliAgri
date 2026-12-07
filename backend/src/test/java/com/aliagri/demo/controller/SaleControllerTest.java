package com.aliagri.demo.controller;

import com.aliagri.demo.config.exceptions.BusinessExceptionHandler;
import com.aliagri.demo.config.exceptions.ValidationExceptionHandler;
import com.aliagri.demo.dto.customerdto.CustomerResponse;
import com.aliagri.demo.dto.saledto.SaleResponse;
import com.aliagri.demo.service.SaleService;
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
import java.util.List;

import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.*;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.delete;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.*;

/**
 * HTTP contract test of SaleController with real Bean Validation + real
 * 
 * @RestControllerAdvice classes. Proves that:
 *                       - @Valid on @RequestBody produces 400 with a "fields"
 *                       map
 *                       - @Valid cascades into nested List<SaleItemRequest> and
 *                       List<AllocationRequest>
 *                       - ResponseStatusException(404/409) from the service
 *                       becomes the same HTTP
 *                       status with a JSON "message"
 *                       - a successful create returns 201 with the sale body
 *
 *                       Standalone MockMvc: no Spring context, no DB, no
 *                       security chain.
 */
@ExtendWith(MockitoExtension.class)
class SaleControllerTest {

    @Mock
    private SaleService saleService;

    private MockMvc mvc;

    @BeforeEach
    void setUp() {
        mvc = MockMvcBuilders
                .standaloneSetup(new SaleController(saleService))
                .setControllerAdvice(new ValidationExceptionHandler(), new BusinessExceptionHandler())
                .build();
    }

    // ---- helpers ----------------------------------------------------------

    private static final String VALID_BODY = """
            {
              "customerId": 1,
              "items": [
                {
                  "productId": 5,
                  "quantity": 2,
                  "price": 10,
                  "allocations": [ { "lotId": 7, "quantity": 2 } ]
                }
              ]
            }
            """;

    private static SaleResponse sampleResponse() {
        CustomerResponse customer = new CustomerResponse(1L, "Ali", "CIN1", "Addr");
        SaleResponse.SaleItemDto item = new SaleResponse.SaleItemDto(
                100L, "Pesticide", "LIC", BigDecimal.valueOf(2), BigDecimal.TEN);
        return new SaleResponse(42L, LocalDate.of(2026, 12, 7),
                BigDecimal.valueOf(20), customer, List.of(item));
    }

    // ---- @Valid / 400 ----------------------------------------------------

    @Test
    void createSale_missingCustomerId_is400_withFieldsMap() throws Exception {
        mvc.perform(post("/api/sales")
                .contentType(MediaType.APPLICATION_JSON)
                .content("""
                        {"items":[{"productId":5,"quantity":2,"price":10,"allocations":[]}]}
                        """))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.message").value("Certains champs sont invalides."))
                .andExpect(jsonPath("$.fields.customerId").value("Le client est obligatoire."));

        verifyNoInteractions(saleService);
    }

    @Test
    void createSale_zeroQuantity_is400_withNestedFieldError() throws Exception {
        mvc.perform(post("/api/sales")
                .contentType(MediaType.APPLICATION_JSON)
                .content("""
                        {"customerId":1,
                         "items":[{"productId":5,"quantity":0,"price":10,"allocations":[]}]}
                        """))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.message").value("Certains champs sont invalides."))
                .andExpect(jsonPath("$.fields['items[0].quantity']")
                        .value("La quantité doit être supérieure à zéro."));

        verifyNoInteractions(saleService);
    }

    @Test
    void createSale_negativePrice_is400_withNestedFieldError() throws Exception {
        mvc.perform(post("/api/sales")
                .contentType(MediaType.APPLICATION_JSON)
                .content("""
                        {"customerId":1,
                         "items":[{"productId":5,"quantity":2,"price":-1,"allocations":[]}]}
                        """))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.fields['items[0].price']")
                        .value("Le prix doit être positif ou nul."));

        verifyNoInteractions(saleService);
    }

    @Test
    void createSale_nullAllocationLotId_is400_withNestedFieldError() throws Exception {
        mvc.perform(post("/api/sales")
                .contentType(MediaType.APPLICATION_JSON)
                .content("""
                        {"customerId":1,
                         "items":[{"productId":5,"quantity":2,"price":10,
                                   "allocations":[{"lotId":null,"quantity":2}]}]}
                        """))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.fields['items[0].allocations[0].lotId']")
                        .value("Le lot est obligatoire dans une affectation."));

        verifyNoInteractions(saleService);
    }

    // ---- service errors via advice --------------------------------------

    @Test
    void createSale_serviceThrows404_is404_withMessage() throws Exception {
        when(saleService.createSale(any()))
                .thenThrow(new ResponseStatusException(HttpStatus.NOT_FOUND, "Client introuvable."));

        mvc.perform(post("/api/sales")
                .contentType(MediaType.APPLICATION_JSON)
                .content(VALID_BODY))
                .andExpect(status().isNotFound())
                .andExpect(jsonPath("$.message").value("Client introuvable."));
    }

    @Test
    void createSale_serviceThrows409_is409_withMessage() throws Exception {
        when(saleService.createSale(any()))
                .thenThrow(new ResponseStatusException(HttpStatus.CONFLICT,
                        "Stock insuffisant dans le lot du 2026-12-01 (1 disponible, 5 demande)."));

        mvc.perform(post("/api/sales")
                .contentType(MediaType.APPLICATION_JSON)
                .content(VALID_BODY))
                .andExpect(status().isConflict())
                .andExpect(jsonPath("$.message").value(
                        "Stock insuffisant dans le lot du 2026-12-01 (1 disponible, 5 demande)."));
    }

    @Test
    void createSale_serviceThrows400_is400_withMessage() throws Exception {
        when(saleService.createSale(any()))
                .thenThrow(new ResponseStatusException(HttpStatus.BAD_REQUEST,
                        "Choisissez le lot d'où sort \"Pesticide\"."));

        mvc.perform(post("/api/sales")
                .contentType(MediaType.APPLICATION_JSON)
                .content(VALID_BODY))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.message").value("Choisissez le lot d'où sort \"Pesticide\"."));
    }

    // ---- happy path ------------------------------------------------------

    @Test
    void createSale_validBody_returns201_withResponseBody() throws Exception {
        when(saleService.createSale(any())).thenReturn(sampleResponse());

        mvc.perform(post("/api/sales")
                .contentType(MediaType.APPLICATION_JSON)
                .content(VALID_BODY))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.id").value(42))
                .andExpect(jsonPath("$.customer.name").value("Ali"))
                .andExpect(jsonPath("$.items[0].productName").value("Pesticide"))
                .andExpect(jsonPath("$.totalAmount").value(20));
    }

    // ---- deleteSale ------------------------------------------------------

    @Test
    void deleteSale_missing_is404_withMessage() throws Exception {
        doThrow(new ResponseStatusException(HttpStatus.NOT_FOUND, "Vente introuvable."))
                .when(saleService).deleteSale(42L);

        mvc.perform(delete("/api/sales/42"))
                .andExpect(status().isNotFound())
                .andExpect(jsonPath("$.message").value("Vente introuvable."));
    }

    @Test
    void deleteSale_existing_returns204() throws Exception {
        mvc.perform(delete("/api/sales/42"))
                .andExpect(status().isNoContent());

        verify(saleService).deleteSale(42L);
    }

    // ---- GET /api/sales --------------------------------------------------

    @Test
    void getAllSales_returns200_array() throws Exception {
        when(saleService.getAllSales()).thenReturn(List.of(sampleResponse()));

        mvc.perform(get("/api/sales"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.length()").value(1))
                .andExpect(jsonPath("$[0].id").value(42));
    }
}