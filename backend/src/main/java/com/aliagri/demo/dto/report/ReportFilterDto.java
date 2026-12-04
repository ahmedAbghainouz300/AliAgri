package com.aliagri.demo.dto.report;

import org.springframework.format.annotation.DateTimeFormat;

import java.time.LocalDate;

public record ReportFilterDto(
        @DateTimeFormat(iso = DateTimeFormat.ISO.DATE)
        LocalDate startDate,
        @DateTimeFormat(iso = DateTimeFormat.ISO.DATE)
        LocalDate endDate,
        String search) {
}