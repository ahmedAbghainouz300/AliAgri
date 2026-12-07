package com.aliagri.demo.controller;

import com.aliagri.demo.dto.report.ReportFilterDto;
import com.aliagri.demo.dto.report.ReportRowDto;
import com.aliagri.demo.service.ReportService;
import com.aliagri.demo.service.report.ExportedFile;
import com.aliagri.demo.service.report.RegistreService;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.ArgumentCaptor;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.http.HttpStatus;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.setup.MockMvcBuilders;
import org.springframework.web.server.ResponseStatusException;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.util.List;

import static org.assertj.core.api.Assertions.assertThat;
import static org.hamcrest.Matchers.containsString;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.verifyNoInteractions;
import static org.mockito.Mockito.when;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.content;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.header;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

/**
 * Contract test of ReportController: request parameters -> filter handed to the
 * services,
 * and the HTTP shape of the responses.
 *
 * NO Spring context is started (standalone MockMvc + Mockito mocks), so it
 * needs no database,
 * no JWT configuration and no JWT_SECRET. Security is deliberately out of scope
 * here.
 *
 * Run: mvn -Dtest=ReportControllerFilterTest test
 */
@ExtendWith(MockitoExtension.class)
class ReportControllerFilterTest {

        private static final String XLSX = "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet";

        @Mock
        private ReportService reportService;

        @Mock
        private RegistreService registreService;

        private MockMvc mvc;

        @BeforeEach
        void setUp() {
                mvc = MockMvcBuilders
                                .standaloneSetup(new ReportController(reportService, registreService))
                                .build();
        }

        // ---- /data ------------------------------------------------------------

        @Test
        void data_withoutParams_usesOpenBoundsAndMatchAll() throws Exception {
                when(reportService.getReport(any())).thenReturn(List.of());

                mvc.perform(get("/api/reports/data"))
                                .andExpect(status().isOk())
                                .andExpect(content().json("[]"));

                ReportFilterDto filter = capturedDataFilter();
                assertThat(filter.startDate()).isNull();
                assertThat(filter.endDate()).isNull();
                assertThat(filter.from()).isEqualTo(LocalDate.of(1900, 1, 1));
                assertThat(filter.to()).isEqualTo(LocalDate.of(2999, 12, 31));
                assertThat(filter.likePattern()).isEqualTo("%");
        }

        @Test
        void data_withRange_passesDatesThrough() throws Exception {
                when(reportService.getReport(any())).thenReturn(List.of());

                mvc.perform(get("/api/reports/data")
                                .param("startDate", "2026-12-01")
                                .param("endDate", "2026-12-31"))
                                .andExpect(status().isOk());

                ReportFilterDto filter = capturedDataFilter();
                assertThat(filter.from()).isEqualTo(LocalDate.of(2026, 12, 1));
                assertThat(filter.to()).isEqualTo(LocalDate.of(2026, 12, 31));
        }

        @Test
        void data_searchIsTrimmedLowerCasedAndWrapped() throws Exception {
                when(reportService.getReport(any())).thenReturn(List.of());

                mvc.perform(get("/api/reports/data").param("search", "  Fournisseur B  "))
                                .andExpect(status().isOk());

                assertThat(capturedDataFilter().likePattern()).isEqualTo("%fournisseur b%");
        }

        @Test
        void data_malformedDate_is400_andServiceIsNotCalled() throws Exception {
                mvc.perform(get("/api/reports/data").param("startDate", "not-a-date"))
                                .andExpect(status().isBadRequest());

                verifyNoInteractions(reportService);
        }

        @Test
        void data_returnsRowsAsGivenByService() throws Exception {
                ReportRowDto row = new ReportRowDto(1L, "ACHAT", LocalDate.of(2026, 12, 5),
                                "B", "0600000000", "P2", "LIC-1", "kg",
                                BigDecimal.ONE, BigDecimal.TEN, BigDecimal.TEN);
                when(reportService.getReport(any())).thenReturn(List.of(row));

                mvc.perform(get("/api/reports/data"))
                                .andExpect(status().isOk())
                                .andExpect(jsonPath("$.length()").value(1))
                                .andExpect(jsonPath("$[0].type").value("ACHAT"))
                                .andExpect(jsonPath("$[0].partyName").value("B"))
                                .andExpect(jsonPath("$[0].partyId").value("0600000000"))
                                .andExpect(jsonPath("$[0].productName").value("P2"))
                                .andExpect(jsonPath("$[0].licenseNumber").value("LIC-1"));
        }

        // ---- /export/{format} -------------------------------------------------

        @Test
        void export_pdf_returnsPdfAttachment() throws Exception {
                when(registreService.export(eq("pdf"), any()))
                                .thenReturn(new ExportedFile(new byte[] { 1, 2, 3 }, "registre_aliagri.pdf",
                                                "application/pdf"));

                mvc.perform(get("/api/reports/export/pdf"))
                                .andExpect(status().isOk())
                                .andExpect(content().contentType("application/pdf"))
                                .andExpect(header().string("Content-Disposition", containsString("attachment")))
                                .andExpect(header().string("Content-Disposition",
                                                containsString("registre_aliagri.pdf")))
                                .andExpect(header().string("Content-Length", "3"))
                                .andExpect(content().bytes(new byte[] { 1, 2, 3 }));
        }

        @Test
        void export_xlsx_returnsSpreadsheetAttachment() throws Exception {
                when(registreService.export(eq("xlsx"), any()))
                                .thenReturn(new ExportedFile(new byte[] { 1, 2, 3 }, "registre_aliagri.xlsx", XLSX));

                mvc.perform(get("/api/reports/export/xlsx"))
                                .andExpect(status().isOk())
                                .andExpect(content().contentType(XLSX))
                                .andExpect(header().string("Content-Disposition",
                                                containsString("registre_aliagri.xlsx")));
        }

        @Test
        void export_unknownFormat_is400_withTheServiceMessage() throws Exception {
                when(registreService.export(eq("csv"), any()))
                                .thenThrow(new ResponseStatusException(HttpStatus.BAD_REQUEST,
                                                "Format d'export inconnu : csv"));

                mvc.perform(get("/api/reports/export/csv"))
                                .andExpect(status().isBadRequest())
                                .andExpect(status().reason(containsString("Format d'export inconnu")));
        }

        @Test
        void export_passesTheFiltersToTheService() throws Exception {
                when(registreService.export(eq("pdf"), any()))
                                .thenReturn(new ExportedFile(new byte[] { 1 }, "registre_aliagri.pdf",
                                                "application/pdf"));

                mvc.perform(get("/api/reports/export/pdf")
                                .param("startDate", "2026-12-01")
                                .param("endDate", "2026-12-31")
                                .param("search", "fournisseur b"))
                                .andExpect(status().isOk());

                ArgumentCaptor<ReportFilterDto> captor = ArgumentCaptor.forClass(ReportFilterDto.class);
                verify(registreService).export(eq("pdf"), captor.capture());

                ReportFilterDto filter = captor.getValue();
                assertThat(filter.from()).isEqualTo(LocalDate.of(2026, 12, 1));
                assertThat(filter.to()).isEqualTo(LocalDate.of(2026, 12, 31));
                assertThat(filter.likePattern()).isEqualTo("%fournisseur b%");
        }

        // ---- helpers ------------------------------------------------------------

        private ReportFilterDto capturedDataFilter() {
                ArgumentCaptor<ReportFilterDto> captor = ArgumentCaptor.forClass(ReportFilterDto.class);
                verify(reportService).getReport(captor.capture());
                return captor.getValue();
        }
}