package com.aliagri.demo.controller;

import com.aliagri.demo.dto.report.ReportFilterDto;
import com.aliagri.demo.service.ReportService;
import com.aliagri.demo.service.report.RegistreExporter;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.mockito.ArgumentCaptor;
import org.springframework.test.web.servlet.MockMvc;

import java.time.LocalDate;
import java.util.List;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertNull;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

class ReportControllerDateFilterTest {

    private ReportService reportService;
    private MockMvc mockMvc;

    @BeforeEach
    void setUp() {
        reportService = mock(ReportService.class);
        when(reportService.getReport(any())).thenReturn(List.of());
        mockMvc = org.springframework.test.web.servlet.setup.MockMvcBuilders
                .standaloneSetup(new ReportController(
                        reportService,
                        mock(RegistreExporter.class),
                        mock(RegistreExporter.class)))
                .build();
    }

    @Test
    void bindsFromDateWithNoToDate() throws Exception {
        mockMvc.perform(get("/api/reports/data").param("startDate", "2026-12-01"))
                .andExpect(status().isOk());

        ReportFilterDto filter = capturedFilter();
        assertEquals(LocalDate.of(2026, 12, 1), filter.startDate());
        assertNull(filter.endDate());
    }

    @Test
    void bindsToDateWithNoFromDate() throws Exception {
        mockMvc.perform(get("/api/reports/data").param("endDate", "2027-01-02"))
                .andExpect(status().isOk());

        ReportFilterDto filter = capturedFilter();
        assertNull(filter.startDate());
        assertEquals(LocalDate.of(2027, 1, 2), filter.endDate());
    }

    @Test
    void bindsBothDateBounds() throws Exception {
        mockMvc.perform(get("/api/reports/data")
                        .param("startDate", "2026-12-01")
                        .param("endDate", "2027-01-02"))
                .andExpect(status().isOk());

        ReportFilterDto filter = capturedFilter();
        assertEquals(LocalDate.of(2026, 12, 1), filter.startDate());
        assertEquals(LocalDate.of(2027, 1, 2), filter.endDate());
    }

    private ReportFilterDto capturedFilter() {
        ArgumentCaptor<ReportFilterDto> captor = ArgumentCaptor.forClass(ReportFilterDto.class);
        verify(reportService).getReport(captor.capture());
        return captor.getValue();
    }
}
