package com.aliagri.demo.service.report;

import com.aliagri.demo.dto.report.ReportFilterDto;
import com.aliagri.demo.model.PurchaseItem;
import com.aliagri.demo.model.SaleItem;
import com.aliagri.demo.repository.PurchaseRepository;
import com.aliagri.demo.repository.SaleRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

import java.util.List;

/**
 * The only class that asks the database for report data. The on-screen report
 * and the
 * PDF / Excel register both go through here, so they always apply the same
 * rules
 * (date range, search, cancelled sales left out).
 */
@Component
@RequiredArgsConstructor
@Transactional(readOnly = true)
public class ReportQueries {

    private final SaleRepository saleRepository;
    private final PurchaseRepository purchaseRepository;

    public List<SaleItem> saleItems(ReportFilterDto filter) {
        validate(filter);
        return saleRepository.searchItems(filter.from(), filter.to(), filter.likePattern());
    }

    public List<PurchaseItem> purchaseItems(ReportFilterDto filter) {
        validate(filter);
        return purchaseRepository.searchItems(filter.from(), filter.to(), filter.likePattern());
    }

    private void validate(ReportFilterDto filter) {
        if (filter.hasInvalidRange()) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST,
                    "La date de début doit être antérieure à la date de fin.");
        }
    }
}