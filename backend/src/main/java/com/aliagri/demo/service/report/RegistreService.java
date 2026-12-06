package com.aliagri.demo.service.report;

import com.aliagri.demo.dto.report.ReportFilterDto;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

import java.io.IOException;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.function.Function;
import java.util.stream.Collectors;

/**
 * Query, assemble, render. The exporters are discovered by Spring: no switch on
 * the format here.
 */
@Service
public class RegistreService {

    private final ReportQueries queries;
    private final RegistreAssembler assembler;
    private final Map<String, RegistreExporter> exporters;

    public RegistreService(ReportQueries queries, RegistreAssembler assembler, List<RegistreExporter> exporters) {
        this.queries = queries;
        this.assembler = assembler;
        this.exporters = exporters.stream()
                .collect(Collectors.toMap(e -> e.format().toLowerCase(Locale.ROOT), Function.identity()));
    }

    @Transactional(readOnly = true)
    public ExportedFile export(String format, ReportFilterDto filter) throws IOException {
        RegistreExporter exporter = exporters.get(format.toLowerCase(Locale.ROOT));
        if (exporter == null) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Format d'export inconnu : " + format);
        }

        List<RegistreLine> lines = assembler.assemble(queries.saleItems(filter), queries.purchaseItems(filter));
        return new ExportedFile(
                exporter.export(lines),
                "registre_aliagri." + exporter.format(),
                exporter.contentType());
    }
}