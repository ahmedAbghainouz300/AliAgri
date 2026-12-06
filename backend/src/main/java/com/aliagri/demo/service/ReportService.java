package com.aliagri.demo.service;

import com.aliagri.demo.dto.report.ReportFilterDto;
import com.aliagri.demo.dto.report.ReportRowDto;
import com.aliagri.demo.model.Purchase;
import com.aliagri.demo.model.PurchaseItem;
import com.aliagri.demo.model.Sale;
import com.aliagri.demo.model.SaleItem;
import com.aliagri.demo.service.report.ReportQueries;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.ArrayList;
import java.util.Comparator;
import java.util.List;

/**
 * Rows of the on-screen report (sales and purchases, newest first). The ONSSA
 * exports live in service.report.
 */
@Service
@RequiredArgsConstructor
@Transactional(readOnly = true)
public class ReportService {

    private final ReportQueries queries;

    public List<ReportRowDto> getReport(ReportFilterDto filter) {
        List<ReportRowDto> rows = new ArrayList<>();

        queries.saleItems(filter).forEach(item -> rows.add(toRow(item)));
        queries.purchaseItems(filter).forEach(item -> rows.add(toRow(item)));

        rows.sort(Comparator.comparing(ReportRowDto::date).reversed());
        return rows;
    }

    private ReportRowDto toRow(SaleItem item) {
        Sale sale = item.getSale();
        return new ReportRowDto(
                sale.getId(),
                "VENTE",
                sale.getSaleDate(),
                sale.getCustomerNameSnapshot(),
                sale.getCustomerCinSnapshot(),
                item.getProductNameSnapshot(),
                item.getLicenseNumberSnapshot(),
                item.getUnitSnapshot(),
                item.getQuantity(),
                item.getPrice(),
                item.getPrice().multiply(item.getQuantity()));
    }

    private ReportRowDto toRow(PurchaseItem item) {
        Purchase purchase = item.getPurchase();
        return new ReportRowDto(
                purchase.getId(),
                "ACHAT",
                purchase.getPurchaseDate(),
                purchase.getProviderNameSnapshot(),
                purchase.getProvider().getPhone(),
                item.getProductNameSnapshot(),
                item.getLicenseNumberSnapshot(),
                item.getUnitSnapshot(),
                item.getQuantity(),
                item.getPrice(),
                item.getPrice().multiply(item.getQuantity()));
    }
}