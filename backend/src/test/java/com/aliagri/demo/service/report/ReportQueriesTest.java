package com.aliagri.demo.service.report;

import com.aliagri.demo.dto.report.ReportFilterDto;
import com.aliagri.demo.repository.PurchaseRepository;
import com.aliagri.demo.repository.SaleRepository;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.web.server.ResponseStatusException;

import java.time.LocalDate;
import java.util.List;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.verifyNoInteractions;
import static org.mockito.Mockito.when;

/**
 * No Spring context: the repositories are mocks. Run: mvn
 * -Dtest=ReportQueriesTest test
 */
@ExtendWith(MockitoExtension.class)
class ReportQueriesTest {

    @Mock
    private SaleRepository saleRepository;

    @Mock
    private PurchaseRepository purchaseRepository;

    private ReportQueries queries() {
        return new ReportQueries(saleRepository, purchaseRepository);
    }

    @Test
    void reversedRange_is400_andNeverReachesTheDatabase() {
        ReportFilterDto reversed = new ReportFilterDto(LocalDate.of(2026, 12, 31), LocalDate.of(2026, 12, 1), null);

        assertThatThrownBy(() -> queries().saleItems(reversed))
                .isInstanceOfSatisfying(ResponseStatusException.class,
                        e -> assertThat(e.getStatusCode().value()).isEqualTo(400));
        assertThatThrownBy(() -> queries().purchaseItems(reversed))
                .isInstanceOfSatisfying(ResponseStatusException.class,
                        e -> assertThat(e.getStatusCode().value()).isEqualTo(400));

        verifyNoInteractions(saleRepository, purchaseRepository);
    }

    @Test
    void saleItems_passesOpenBoundsAndPatternToTheRepository() {
        when(saleRepository.searchItems(LocalDate.of(1900, 1, 1), LocalDate.of(2999, 12, 31), "%herbicide%"))
                .thenReturn(List.of());

        assertThat(queries().saleItems(new ReportFilterDto(null, null, "  Herbicide "))).isEmpty();

        verify(saleRepository).searchItems(LocalDate.of(1900, 1, 1), LocalDate.of(2999, 12, 31), "%herbicide%");
    }

    @Test
    void purchaseItems_passesTheGivenRangeToTheRepository() {
        LocalDate from = LocalDate.of(2026, 11, 1);
        LocalDate to = LocalDate.of(2026, 11, 30);
        when(purchaseRepository.searchItems(from, to, "%")).thenReturn(List.of());

        assertThat(queries().purchaseItems(new ReportFilterDto(from, to, null))).isEmpty();

        verify(purchaseRepository).searchItems(from, to, "%");
    }
}