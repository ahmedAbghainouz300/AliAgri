import { Component, Input, Output, EventEmitter } from '@angular/core';
import { StatusBadgeComponent } from '../../../../shared/status-badge/status-badge.component';
import { Product } from '../../../../core/services/product.service';

export type StockStatus = 'success' | 'warning' | 'danger';

/** Below this quantity a product is flagged as "Stock faible". */
export const LOW_STOCK_THRESHOLD = 10;

export const STATUS_LABELS: Record<StockStatus, string> = {
  success: 'Disponible',
  warning: 'Stock faible',
  danger: 'Épuisé',
};

export function getStockStatus(quantity: number): StockStatus {
  if (quantity <= 0) return 'danger';
  if (quantity < LOW_STOCK_THRESHOLD) return 'warning';
  return 'success';
}

@Component({
  selector: 'tr[app-product-row]',
  standalone: true,
  imports: [StatusBadgeComponent],
  templateUrl: './product-row.component.html',
  styleUrl: './product-row.component.css',
})
export class ProductRowComponent {
  @Input({ required: true }) product!: Product;
  @Input() categoryName = '';
  @Input() unitName = '';

  @Output() edit = new EventEmitter<Product>();
  @Output() delete = new EventEmitter<Product>();

  getStatus(): StockStatus {
    return getStockStatus(this.product.stockQuantity);
  }

  getStatusText(): string {
    return STATUS_LABELS[this.getStatus()];
  }

  onEdit() {
    this.edit.emit(this.product);
  }

  onDelete() {
    this.delete.emit(this.product);
  }
}
