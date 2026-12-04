package com.aliagri.demo.service;

import com.aliagri.demo.model.Product;
import com.aliagri.demo.repository.StockLotRepository;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.boot.ApplicationArguments;
import org.springframework.boot.ApplicationRunner;
import org.springframework.data.domain.PageRequest;
import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.util.List;

@Slf4j
@Component
@RequiredArgsConstructor
public class StockLotBackfill implements ApplicationRunner {

    private final StockLotRepository lots;
    private final StockService stockService;

    @Override
    @Transactional
    public void run(ApplicationArguments args) {
        List<Product> withoutLots = lots.findProductsWithStockButNoLots();

        for (Product product : withoutLots) {
            BigDecimal cost = lots.latestPurchasePrice(product.getId(), PageRequest.of(0, 1))
                    .stream().findFirst().orElse(null);
            stockService.openingStock(product, product.getStockQuantity(), cost);
        }
        if (!withoutLots.isEmpty()) {
            log.info("Stock lots: created an opening lot for {} existing product(s).", withoutLots.size());
        }

        lots.findProductsWithStockMismatch().forEach(p ->
                log.warn("Stock lots: product #{} \"{}\" has cached stock {} that differs from the sum of its lots.",
                        p.getId(), p.getName(), p.getStockQuantity()));
    }
}
