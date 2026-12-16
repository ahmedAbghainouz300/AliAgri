import { Injectable, inject, signal } from '@angular/core';
import { Observable, defer, finalize, tap } from 'rxjs';
import {
  PurchaseResponse,
  PurchaseService,
  PurchaseRequest,
} from '../../core/services/purchase.service';
import { Product, ProductService } from '../../core/services/product.service';
import {
  Provider,
  ProviderService,
} from '../../core/services/provider.service';
import { mapApiError } from '../../core/utils/map-api-error';

@Injectable()
export class PurchasesFacade {
  private readonly purchaseService = inject(PurchaseService);
  private readonly productService = inject(ProductService);
  private readonly providerService = inject(ProviderService);

  private readonly _purchases = signal<PurchaseResponse[]>([]);
  private readonly _products = signal<Product[]>([]);
  private readonly _providers = signal<Provider[]>([]);
  private readonly _loading = signal(true);
  private readonly _saving = signal(false);

  readonly purchases = this._purchases.asReadonly();
  readonly products = this._products.asReadonly();
  readonly providers = this._providers.asReadonly();
  readonly loading = this._loading.asReadonly();
  readonly saving = this._saving.asReadonly();

  load(): Observable<PurchaseResponse[]> {
    return defer(() => {
      this._loading.set(true);
      return this.purchaseService.getPurchases().pipe(
        tap((purchases) => this._purchases.set(purchases)),
        mapApiError<PurchaseResponse[]>(),
        finalize(() => this._loading.set(false)),
      );
    });
  }

  prepareForm(): void {
    this.providerService.getProviders().subscribe({
      next: (providers) => this._providers.set(providers),
      error: () => undefined,
    });
    this.productService.getProducts().subscribe({
      next: (products) => this._products.set(products),
      error: () => undefined,
    });
  }

  create(payload: PurchaseRequest): Observable<PurchaseResponse> {
    return defer(() => {
      this._saving.set(true);
      return this.purchaseService.createPurchase(payload).pipe(
        tap((created) => this._purchases.update((list) => [created, ...list])),
        mapApiError<PurchaseResponse>(),
        finalize(() => this._saving.set(false)),
      );
    });
  }

  delete(id: number): Observable<void> {
    return this.purchaseService.deletePurchase(id).pipe(
      tap(() =>
        this._purchases.update((list) => list.filter((p) => p.id !== id)),
      ),
      mapApiError<void>(),
    );
  }
}
