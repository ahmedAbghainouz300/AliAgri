package com.aliagri.demo.dto.report;

import org.springframework.format.annotation.DateTimeFormat;

import java.time.LocalDate;
import java.util.Locale;

/**
 * Query parameters shared by GET /api/reports/data and GET
 * /api/reports/export/{format}:
 * ?startDate=2026-11-01&endDate=2026-11-30&search=herbicide
 * Every field is optional. The record knows how to turn itself into query
 * values,
 * so no other class repeats these rules.
 */
public record ReportFilterDto(
                @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate startDate,
                @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate endDate,
                String search) {

        private static final LocalDate OPEN_START = LocalDate.of(1900, 1, 1);
        private static final LocalDate OPEN_END = LocalDate.of(2999, 12, 31);

        /** Never null: a missing start date becomes an open bound. */
        public LocalDate from() {
                return startDate != null ? startDate : OPEN_START;
        }

        /** Never null: a missing end date becomes an open bound. */
        public LocalDate to() {
                return endDate != null ? endDate : OPEN_END;
        }

        public boolean hasInvalidRange() {
                return startDate != null && endDate != null && startDate.isAfter(endDate);
        }

        /**
         * "%" when there is no search, otherwise a lower-case "contains" pattern with
         * LIKE wildcards escaped.
         */
        public String likePattern() {
                if (search == null || search.isBlank()) {
                        return "%";
                }
                String escaped = search.trim().toLowerCase(Locale.ROOT)
                                .replace("\\", "\\\\")
                                .replace("%", "\\%")
                                .replace("_", "\\_");
                return "%" + escaped + "%";
        }

        public ReportFilterDto withoutSearch() {
                return new ReportFilterDto(startDate, endDate, null);
        }
}