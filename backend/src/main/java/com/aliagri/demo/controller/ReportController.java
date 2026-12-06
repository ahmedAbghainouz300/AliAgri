package com.aliagri.demo.controller;

import com.aliagri.demo.dto.report.ReportFilterDto;
import com.aliagri.demo.dto.report.ReportRowDto;
import com.aliagri.demo.service.ReportService;
import com.aliagri.demo.service.report.ExportedFile;
import com.aliagri.demo.service.report.RegistreService;
import lombok.RequiredArgsConstructor;
import org.springframework.http.ContentDisposition;
import org.springframework.http.HttpHeaders;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import java.io.IOException;
import java.util.List;

@RestController
@RequestMapping("/api/reports")
@RequiredArgsConstructor
public class ReportController {

    private final ReportService reportService;
    private final RegistreService registreService;

    /**
     * ?startDate=2026-11-01&endDate=2026-11-30&search=herbicide (all optional,
     * bound into the record).
     */
    @GetMapping("/data")
    public List<ReportRowDto> data(ReportFilterDto filter) {
        return reportService.getReport(filter);
    }

    /** format: "pdf" or "xlsx". Same filter parameters as /data. */
    @GetMapping("/export/{format}")
    public ResponseEntity<byte[]> export(@PathVariable String format, ReportFilterDto filter) throws IOException {
        ExportedFile file = registreService.export(format, filter);
        return ResponseEntity.ok()
                .header(HttpHeaders.CONTENT_DISPOSITION,
                        ContentDisposition.attachment().filename(file.filename()).build().toString())
                .contentType(MediaType.parseMediaType(file.contentType()))
                .contentLength(file.content().length)
                .body(file.content());
    }
}