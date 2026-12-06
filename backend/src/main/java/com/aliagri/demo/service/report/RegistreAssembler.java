package com.aliagri.demo.service.report;

import com.aliagri.demo.model.PurchaseItem;
import com.aliagri.demo.model.SaleItem;
import org.springframework.stereotype.Component;

import java.util.ArrayList;
import java.util.Comparator;
import java.util.List;
import java.util.Locale;

/**
 * Builds the register lines. This is the ONE place that decides the order and
 * the pairing,
 * so the PDF and the Excel file can never disagree:
 * - sales and purchases are each sorted oldest first;
 * - line 1 = first sale + first purchase, line 2 = second sale + second
 * purchase, ...
 * (each side keeps its own date column, and the register needs fewer pages).
 */
@Component
public class RegistreAssembler {

    private static final Comparator<SaleItem> SALE_ORDER = Comparator
            .comparing((SaleItem i) -> i.getSale().getSaleDate())
            .thenComparing(i -> i.getSale().getId())
            .thenComparing(SaleItem::getId);

    private static final Comparator<PurchaseItem> PURCHASE_ORDER = Comparator
            .comparing((PurchaseItem i) -> i.getPurchase().getPurchaseDate())
            .thenComparing(i -> i.getPurchase().getId())
            .thenComparing(PurchaseItem::getId);

    public List<RegistreLine> assemble(List<SaleItem> saleItems, List<PurchaseItem> purchaseItems) {
        List<RegistreLine.SaleEntry> sales = saleItems.stream().sorted(SALE_ORDER).map(this::toEntry).toList();
        List<RegistreLine.PurchaseEntry> purchases = purchaseItems.stream().sorted(PURCHASE_ORDER).map(this::toEntry)
                .toList();

        int count = Math.max(sales.size(), purchases.size());
        List<RegistreLine> lines = new ArrayList<>(count);
        for (int i = 0; i < count; i++) {
            lines.add(new RegistreLine(
                    i < sales.size() ? sales.get(i) : null,
                    i < purchases.size() ? purchases.get(i) : null));
        }
        return lines;
    }

    private RegistreLine.SaleEntry toEntry(SaleItem item) {
        var sale = item.getSale();
        return new RegistreLine.SaleEntry(
                sale.getCustomerCinSnapshot(),
                sale.getCustomerNameSnapshot(),
                item.getQuantity(),
                item.getUnitSnapshot(),
                item.getLicenseNumberSnapshot(),
                item.getProductNameSnapshot(),
                sale.getSaleDate());
    }

    private RegistreLine.PurchaseEntry toEntry(PurchaseItem item) {
        var purchase = item.getPurchase();
        String seller = purchase.getProviderNameSnapshot();
        return new RegistreLine.PurchaseEntry(
                seller == null ? "" : seller.toUpperCase(Locale.ROOT), // register convention: sellers in capitals
                item.getQuantity(),
                item.getUnitSnapshot(),
                item.getLicenseNumberSnapshot(),
                item.getProductNameSnapshot(),
                purchase.getPurchaseDate());
    }
}