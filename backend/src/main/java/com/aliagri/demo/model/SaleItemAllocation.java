package com.aliagri.demo.model;

import jakarta.persistence.*;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;
import org.hibernate.annotations.Check;

import java.math.BigDecimal;

@Entity
@Table(name = "sale_item_allocation",
        uniqueConstraints = @UniqueConstraint(name = "uq_allocation_item_lot",
                columnNames = {"sale_item_id", "stock_lot_id"}),
        indexes = @Index(name = "idx_allocation_lot", columnList = "stock_lot_id"))
@Check(name = "ck_allocation_quantity", constraints = "quantity > 0")
@Getter
@Setter
@NoArgsConstructor
public class SaleItemAllocation {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "sale_item_id", nullable = false)
    private SaleItem saleItem;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "stock_lot_id", nullable = false)
    private StockLot stockLot;

    @Column(nullable = false, precision = 38, scale = 2)
    private BigDecimal quantity;

    @Column(name = "unit_cost_snapshot", precision = 10, scale = 2)
    private BigDecimal unitCostSnapshot;
}
