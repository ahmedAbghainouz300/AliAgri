import { Injectable, inject, signal } from '@angular/core';
import { Observable, defer, finalize, forkJoin, tap } from 'rxjs';
import { SaleService, SaleResponse } from '../../core/services/sale.service';
import {
  PurchaseService,
  PurchaseResponse,
} from '../../core/services/purchase.service';
import { ProductService, Product } from '../../core/services/product.service';
import { mapApiError } from '../../core/utils/map-api-error';

@Injectable()
export class DashboardFacade {
  private readonly saleService = inject(SaleService);
  private readonly purchaseService = inject(PurchaseService);
  private readonly productService = inject(ProductService);

  private readonly _sales = signal<SaleResponse[]>([]);
  private readonly _purchases = signal<PurchaseResponse[]>([]);
  private readonly _products = signal<Product[]>([]);
  private readonly _loading = signal(true);

  readonly sales = this._sales.asReadonly();
  readonly purchases = this._purchases.asReadonly();
  readonly products = this._products.asReadonly();
  readonly loading = this._loading.asReadonly();

  load(): Observable<{
    sales: SaleResponse[];
    purchases: PurchaseResponse[];
    products: Product[];
  }> {
    return defer(() => {
      this._loading.set(true);
      return forkJoin({
        sales: this.saleService.getSales(),
        purchases: this.purchaseService.getPurchases(),
        products: this.productService.getProducts(),
      }).pipe(
        tap(({ sales, purchases, products }) => {
          this._sales.set(sales);
          this._purchases.set(purchases);
          this._products.set(products);
        }),
        mapApiError<{
          sales: SaleResponse[];
          purchases: PurchaseResponse[];
          products: Product[];
        }>(),
        finalize(() => this._loading.set(false)),
      );
    });
  }
}
