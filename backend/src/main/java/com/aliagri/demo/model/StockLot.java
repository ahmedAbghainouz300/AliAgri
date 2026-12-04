package com.aliagri.demo.model;

import jakarta.persistence.*;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;
import org.hibernate.annotations.Check;

import java.math.BigDecimal;
import java.time.Instant;
import java.time.LocalDate;

@Entity
@Table(name = "stock_lot",
        indexes = @Index(name = "idx_stock_lot_product", columnList = "product_id, received_date, id"))
@Check(name = "ck_stock_lot_quantities",
        constraints = "initial_quantity > 0 and remaining_quantity >= 0 and remaining_quantity <= initial_quantity")
@Getter
@Setter
@NoArgsConstructor
public class StockLot {

    public enum Source { PURCHASE, OPENING, ADJUSTMENT }

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "product_id", nullable = false)
    private Product product;

    @OneToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "purchase_item_id", unique = true)
    private PurchaseItem purchaseItem;

    @Enumerated(EnumType.STRING)
    @Column(nullable = false, length = 20)
    private Source source;

    @Column(name = "provider_name_snapshot")
    private String providerNameSnapshot;

    @Column(name = "batch_number", length = 100)
    private String batchNumber;

    @Column(name = "expiry_date")
    private LocalDate expiryDate;

    @Column(name = "received_date", nullable = false)
    private LocalDate receivedDate;

    @Column(name = "initial_quantity", nullable = false, precision = 38, scale = 2)
    private BigDecimal initialQuantity;

    @Column(name = "remaining_quantity", nullable = false, precision = 38, scale = 2)
    private BigDecimal remainingQuantity;

    @Column(name = "unit_cost", precision = 10, scale = 2)
    private BigDecimal unitCost;

    @Column(name = "created_at", nullable = false, updatable = false)
    private Instant createdAt = Instant.now();
}
