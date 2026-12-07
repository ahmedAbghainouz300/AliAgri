package com.aliagri.demo.service;

import com.aliagri.demo.model.*;
import com.aliagri.demo.repository.ProductRepository;
import com.aliagri.demo.repository.SaleItemAllocationRepository;
import com.aliagri.demo.repository.StockLotRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Propagation;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.util.*;

@Service
@RequiredArgsConstructor
public class StockService {

    private final StockLotRepository lots;
    private final SaleItemAllocationRepository allocations;
    private final ProductRepository products;

    public record LotPick(Long lotId, BigDecimal quantity) {
    }

    @Transactional(propagation = Propagation.MANDATORY)
    public StockLot receive(PurchaseItem item) {
        Purchase purchase = item.getPurchase();

        StockLot lot = new StockLot();
        lot.setProduct(item.getProduct());
        lot.setPurchaseItem(item);
        lot.setSource(StockLot.Source.PURCHASE);
        lot.setProviderNameSnapshot(purchase.getProviderNameSnapshot());
        lot.setReceivedDate(purchase.getPurchaseDate());
        lot.setInitialQuantity(item.getQuantity());
        lot.setRemainingQuantity(item.getQuantity());
        lot.setUnitCost(item.getPrice());
        lots.save(lot);

        syncProductStock(item.getProduct());
        return lot;
    }

    @Transactional(propagation = Propagation.MANDATORY)
    public void cancelReceive(PurchaseItem item) {
        lots.findByPurchaseItemId(item.getId()).ifPresent(found -> {
            StockLot lot = lots.lockByIds(List.of(found.getId())).get(0);
            if (lot.getRemainingQuantity().compareTo(lot.getInitialQuantity()) != 0) {
                throw conflict("Ce lot est déjà entamé par des ventes : l'achat ne peut plus être annulé.");
            }
            lots.delete(lot);
            syncProductStock(lot.getProduct());
        });
    }

    @Transactional(propagation = Propagation.MANDATORY)
    public void openingStock(Product product, BigDecimal quantity) {
        openingStock(product, quantity, null);
    }

    @Transactional(propagation = Propagation.MANDATORY)
    public void openingStock(Product product, BigDecimal quantity, BigDecimal unitCost) {
        if (quantity == null || quantity.signum() <= 0)
            return;

        StockLot lot = new StockLot();
        lot.setProduct(product);
        lot.setSource(StockLot.Source.OPENING);
        lot.setReceivedDate(LocalDate.now());
        lot.setInitialQuantity(quantity);
        lot.setRemainingQuantity(quantity);
        lot.setUnitCost(unitCost);
        lots.save(lot);

        syncProductStock(product);
    }

    @Transactional(propagation = Propagation.MANDATORY)
    public void allocate(SaleItem item, List<LotPick> picks) {
        Product product = item.getProduct();
        BigDecimal needed = item.getQuantity();

        if (picks == null || picks.isEmpty()) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST,
                    "Choisissez le lot d'où sort \"" + product.getName() + "\".");
        }

        Map<Long, BigDecimal> perLot = new LinkedHashMap<>();
        for (LotPick pick : picks) {
            if (pick.quantity() == null || pick.quantity().signum() <= 0)
                continue;
            perLot.merge(pick.lotId(), pick.quantity(), BigDecimal::add);
        }
        BigDecimal total = perLot.values().stream().reduce(BigDecimal.ZERO, BigDecimal::add);
        if (total.compareTo(needed) != 0) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST,
                    "Les quantités choisies par lot (" + total + ") doivent égaler la quantité vendue ("
                            + needed + ") pour \"" + product.getName() + "\".");
        }

        Map<Long, StockLot> locked = new HashMap<>();
        lots.lockByIds(perLot.keySet()).forEach(l -> locked.put(l.getId(), l));

        perLot.forEach((lotId, qty) -> {
            StockLot lot = locked.get(lotId);
            if (lot == null || !lot.getProduct().getId().equals(product.getId())) {
                throw conflict("Lot invalide pour le produit \"" + product.getName() + "\".");
            }
            if (lot.getRemainingQuantity().compareTo(qty) < 0) {
                throw conflict("Stock insuffisant dans le lot du " + lot.getReceivedDate()
                        + " (" + lot.getRemainingQuantity() + " disponible, " + qty + " demandé).");
            }
            lot.setRemainingQuantity(lot.getRemainingQuantity().subtract(qty));

            SaleItemAllocation allocation = new SaleItemAllocation();
            allocation.setSaleItem(item);
            allocation.setStockLot(lot);
            allocation.setQuantity(qty);
            allocation.setUnitCostSnapshot(lot.getUnitCost());
            allocations.save(allocation);
        });

        syncProductStock(product);
    }

    @Transactional(propagation = Propagation.MANDATORY)
    public void restoreSale(Sale sale) {
        List<Long> itemIds = sale.getItems().stream().map(SaleItem::getId).toList();
        if (itemIds.isEmpty())
            return;

        List<SaleItemAllocation> used = allocations.findBySaleItemIdIn(itemIds);
        if (used.isEmpty())
            return;

        Map<Long, StockLot> locked = new HashMap<>();
        lots.lockByIds(used.stream().map(a -> a.getStockLot().getId()).toList())
                .forEach(l -> locked.put(l.getId(), l));

        Set<Product> touched = new HashSet<>();
        for (SaleItemAllocation allocation : used) {
            StockLot lot = locked.get(allocation.getStockLot().getId());
            lot.setRemainingQuantity(lot.getRemainingQuantity().add(allocation.getQuantity()));
            touched.add(lot.getProduct());
        }

        allocations.deleteAll(used);
        touched.forEach(this::syncProductStock);
    }

    private void syncProductStock(Product product) {
        product.setStockQuantity(lots.sumRemaining(product.getId()));
        products.save(product);
    }

    private ResponseStatusException conflict(String message) {
        return new ResponseStatusException(HttpStatus.CONFLICT, message);
    }
}