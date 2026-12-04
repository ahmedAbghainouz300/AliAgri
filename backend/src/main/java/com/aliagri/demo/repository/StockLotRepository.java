package com.aliagri.demo.repository;

import com.aliagri.demo.model.Product;
import com.aliagri.demo.model.StockLot;
import jakarta.persistence.LockModeType;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Lock;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.math.BigDecimal;
import java.util.Collection;
import java.util.List;
import java.util.Optional;

public interface StockLotRepository extends JpaRepository<StockLot, Long> {

    List<StockLot> findByProductIdOrderByReceivedDateAscIdAsc(Long productId);

    Optional<StockLot> findByPurchaseItemId(Long purchaseItemId);

    @Lock(LockModeType.PESSIMISTIC_WRITE)
    @Query("select l from StockLot l where l.id in :ids order by l.id")
    List<StockLot> lockByIds(@Param("ids") Collection<Long> ids);

    @Query("select coalesce(sum(l.remainingQuantity), 0) from StockLot l where l.product.id = :productId")
    BigDecimal sumRemaining(@Param("productId") Long productId);

    @Query("""
            select p from Product p
            where p.stockQuantity > 0
              and not exists (select 1 from StockLot l where l.product = p)
            """)
    List<Product> findProductsWithStockButNoLots();

    @Query("""
            select pi.price from PurchaseItem pi
            where pi.product.id = :productId
            order by pi.purchase.purchaseDate desc, pi.id desc
            """)
    List<BigDecimal> latestPurchasePrice(@Param("productId") Long productId, Pageable pageable);

    @Query("""
            select p from Product p
            where p.stockQuantity <>
                  (select coalesce(sum(l.remainingQuantity), 0) from StockLot l where l.product = p)
            """)
    List<Product> findProductsWithStockMismatch();
}
