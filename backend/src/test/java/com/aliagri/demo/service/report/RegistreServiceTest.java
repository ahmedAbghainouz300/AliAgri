package com.aliagri.demo.service.report;

import com.aliagri.demo.dto.report.ReportFilterDto;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.web.server.ResponseStatusException;

import java.util.List;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

/**
 * No Spring context: queries and assembler are mocks, the exporter is a tiny
 * fake.
 */
@ExtendWith(MockitoExtension.class)
class RegistreServiceTest {

    @Mock
    private ReportQueries queries;

    @Mock
    private RegistreAssembler assembler;

    private final RegistreExporter fakePdf = new RegistreExporter() {
        @Override
        public String format() {
            return "pdf";
        }

        @Override
        public String contentType() {
            return "application/pdf";
        }

        @Override
        public byte[] export(List<RegistreLine> lines) {
            return new byte[] { 9, 9 };
        }
    };

    private RegistreService service() {
        return new RegistreService(queries, assembler, List.of(fakePdf));
    }

    @Test
    void knownFormat_usesTheMatchingExporter_caseInsensitive() throws Exception {
        ExportedFile file = service().export("PDF", new ReportFilterDto(null, null, null));

        assertThat(file.content()).containsExactly(9, 9);
        assertThat(file.filename()).isEqualTo("registre_aliagri.pdf");
        assertThat(file.contentType()).isEqualTo("application/pdf");
    }

    @Test
    void unknownFormat_is400_withAFrenchMessage() {
        assertThatThrownBy(() -> service().export("csv", new ReportFilterDto(null, null, null)))
                .isInstanceOfSatisfying(ResponseStatusException.class, e -> {
                    assertThat(e.getStatusCode().value()).isEqualTo(400);
                    assertThat(e.getReason()).contains("Format d'export inconnu");
                });
    }
}