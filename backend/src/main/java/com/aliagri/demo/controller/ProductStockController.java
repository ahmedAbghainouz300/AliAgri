package com.aliagri.demo.controller;

import com.aliagri.demo.model.Product;
import com.aliagri.demo.model.StockLot;
import com.aliagri.demo.repository.ProductRepository;
import com.aliagri.demo.repository.StockLotRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.server.ResponseStatusException;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.time.LocalDate;
import java.util.*;

@RestController
@RequestMapping("/api/products/{productId}/stock")
@RequiredArgsConstructor
public class ProductStockController {

        private final ProductRepository products;
        private final StockLotRepository lots;

        public record LotDto(Long id, String source, String providerName, LocalDate receivedDate,
                        String batchNumber, LocalDate expiryDate, BigDecimal initialQuantity,
                        BigDecimal remainingQuantity, BigDecimal unitCost) {
        }

        public record CostTierDto(BigDecimal unitCost, BigDecimal remainingQuantity, int lotCount) {
        }

        public record ProductStockDto(Long productId, String name, String licenseNumber, String category,
                        String unit, BigDecimal totalStock, BigDecimal averageCost,
                        BigDecimal stockValue, List<CostTierDto> tiers, List<LotDto> lots) {
        }

        @GetMapping
        @Transactional(readOnly = true)
        public ProductStockDto stock(@PathVariable Long productId,
                        @RequestParam(defaultValue = "false") boolean onlyAvailable) {
                Product product = products.findById(productId)
                                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND,
                                                "Produit introuvable."));

                List<StockLot> found = lots.findByProductIdOrderByReceivedDateAscIdAsc(productId).stream()
                                .filter(l -> !onlyAvailable || l.getRemainingQuantity().signum() > 0)
                                .toList();

                BigDecimal total = product.getStockQuantity();
                if (onlyAvailable) {
                        total = found.stream().map(StockLot::getRemainingQuantity)
                                        .reduce(BigDecimal.ZERO, BigDecimal::add);
                }

                BigDecimal value = found.stream()
                                .filter(l -> l.getUnitCost() != null)
                                .map(l -> l.getRemainingQuantity().multiply(l.getUnitCost()))
                                .reduce(BigDecimal.ZERO, BigDecimal::add);

                BigDecimal pricedQty = found.stream()
                                .filter(l -> l.getUnitCost() != null)
                                .map(StockLot::getRemainingQuantity)
                                .reduce(BigDecimal.ZERO, BigDecimal::add);

                BigDecimal average = pricedQty.signum() == 0
                                ? null
                                : value.divide(pricedQty, 2, RoundingMode.HALF_UP);

                Map<BigDecimal, BigDecimal> qtyByCost = new TreeMap<>();
                Map<BigDecimal, Integer> lotsByCost = new HashMap<>();
                BigDecimal noCostQty = BigDecimal.ZERO;
                int noCostLots = 0;
                for (StockLot lot : found) {
                        if (lot.getRemainingQuantity().signum() <= 0)
                                continue;
                        if (lot.getUnitCost() == null) {
                                noCostQty = noCostQty.add(lot.getRemainingQuantity());
                                noCostLots++;
                        } else {
                                BigDecimal key = lot.getUnitCost().setScale(2, RoundingMode.HALF_UP);
                                qtyByCost.merge(key, lot.getRemainingQuantity(), BigDecimal::add);
                                lotsByCost.merge(key, 1, Integer::sum);
                        }
                }

                List<CostTierDto> tiers = new ArrayList<>();
                qtyByCost.forEach((cost, qty) -> tiers.add(new CostTierDto(cost, qty, lotsByCost.get(cost))));
                if (noCostLots > 0)
                        tiers.add(new CostTierDto(null, noCostQty, noCostLots));

                return new ProductStockDto(
                                product.getId(),
                                product.getName(),
                                product.getLicenseNumber(),
                                product.getCategory() != null ? product.getCategory().getName() : null,
                                product.getUnit() != null ? product.getUnit().getName() : null,
                                total,
                                average,
                                value,
                                tiers,
                                found.stream().map(this::toDto).toList());
        }

        private LotDto toDto(StockLot lot) {
                return new LotDto(
                                lot.getId(),
                                lot.getSource().name(),
                                lot.getProviderNameSnapshot(),
                                lot.getReceivedDate(),
                                lot.getBatchNumber(),
                                lot.getExpiryDate(),
                                lot.getInitialQuantity(),
                                lot.getRemainingQuantity(),
                                lot.getUnitCost());
        }
}
