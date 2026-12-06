package com.aliagri.demo.service.report;

import com.aliagri.demo.dto.report.ReportFilterDto;

import java.time.LocalDate;
import java.util.Locale;

/**
 * Single source of truth for translating a {@link ReportFilterDto} into the
 * query parameters used by the report data endpoint and the PDF/Excel exports.
 * Keeping this in one place guarantees the screen and the exports always agree.
 */
public final class ReportFilters {

    private ReportFilters() {
    }

    /** Never null: a missing start/end date becomes an open bound. */
    public static LocalDate start(ReportFilterDto filter) {
        return filter != null && filter.startDate() != null
                ? filter.startDate()
                : LocalDate.of(1, 1, 1);
    }

    /** Never null: a missing start/end date becomes an open bound. */
    public static LocalDate end(ReportFilterDto filter) {
        return filter != null && filter.endDate() != null
                ? filter.endDate()
                : LocalDate.of(9999, 12, 31);
    }

    /**
     * LIKE pattern: "%" when there is no search, otherwise a case-insensitive
     * contains.
     */
    public static String likePattern(ReportFilterDto filter) {
        String search = filter == null ? null : filter.search();
        if (search == null || search.isBlank()) {
            return "%";
        }
        String escaped = search.trim().toLowerCase(Locale.ROOT)
                .replace("\\", "\\\\")
                .replace("%", "\\%")
                .replace("_", "\\_");
        return "%" + escaped + "%";
    }
}