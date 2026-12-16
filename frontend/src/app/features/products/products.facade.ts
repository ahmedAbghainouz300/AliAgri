import { Injectable, inject, signal, computed } from '@angular/core';
import { Observable, defer, finalize, tap } from 'rxjs';
import {
  Product,
  ProductService,
  Category,
  Unit,
} from '../../core/services/product.service';
import { CategoryService } from '../../core/services/category.service';
import { UnitService } from '../../core/services/unit.service';
import { mapApiError } from '../../core/utils/map-api-error';

@Injectable()
export class ProductsFacade {
  private readonly productService = inject(ProductService);
  private readonly categoryService = inject(CategoryService);
  private readonly unitService = inject(UnitService);

  private readonly _products = signal<Product[]>([]);
  private readonly _categories = signal<Category[]>([]);
  private readonly _units = signal<Unit[]>([]);
  private readonly _loading = signal(true);
  private readonly _saving = signal(false);

  readonly products = this._products.asReadonly();
  readonly categories = this._categories.asReadonly();
  readonly units = this._units.asReadonly();
  readonly loading = this._loading.asReadonly();
  readonly saving = this._saving.asReadonly();

  readonly unitLookup = computed(() => {
    const map = new Map<number, string>();
    this._units().forEach((u) => map.set(u.id, u.name));
    return map;
  });

  load(): Observable<Product[]> {
    return defer(() => {
      this._loading.set(true);
      return this.productService.getProducts().pipe(
        tap((products) => this._products.set(products)),
        mapApiError<Product[]>(),
        finalize(() => this._loading.set(false)),
      );
    });
  }

  loadLookups(): void {
    this.categoryService.getCategories().subscribe({
      next: (c) => this._categories.set(c),
      error: () => undefined,
    });
    this.unitService.getUnits().subscribe({
      next: (u) => this._units.set(u),
      error: () => undefined,
    });
  }

  create(payload: Partial<Product>): Observable<Product> {
    return defer(() => {
      this._saving.set(true);
      return this.productService.createProduct(payload as Product).pipe(
        tap((created) => this._products.update((list) => [...list, created])),
        mapApiError<Product>(),
        finalize(() => this._saving.set(false)),
      );
    });
  }

  update(id: number, payload: Partial<Product>): Observable<Product> {
    return defer(() => {
      this._saving.set(true);
      return this.productService.updateProduct(id, payload as Product).pipe(
        tap((updated) =>
          this._products.update((list) =>
            list.map((p) => (p.id === id ? updated : p)),
          ),
        ),
        mapApiError<Product>(),
        finalize(() => this._saving.set(false)),
      );
    });
  }

  delete(id: number): Observable<void> {
    return this.productService.deleteProduct(id).pipe(
      tap(() =>
        this._products.update((list) => list.filter((p) => p.id !== id)),
      ),
      mapApiError<void>(),
    );
  }
}
