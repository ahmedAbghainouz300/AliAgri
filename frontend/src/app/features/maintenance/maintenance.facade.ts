import { Injectable, inject, signal } from '@angular/core';
import { Observable, defer, finalize, tap, forkJoin } from 'rxjs';
import { CategoryService } from '../../core/services/category.service';
import { UnitService } from '../../core/services/unit.service';
import { Category, Unit } from '../../core/services/product.service';
import { mapApiError } from '../../core/utils/map-api-error';

@Injectable()
export class MaintenanceFacade {
  private readonly categoryService = inject(CategoryService);
  private readonly unitService = inject(UnitService);

  private readonly _categories = signal<Category[]>([]);
  private readonly _units = signal<Unit[]>([]);
  private readonly _loading = signal(true);
  private readonly _saving = signal(false);

  readonly categories = this._categories.asReadonly();
  readonly units = this._units.asReadonly();
  readonly loading = this._loading.asReadonly();
  readonly saving = this._saving.asReadonly();

  load(): Observable<{ categories: Category[]; units: Unit[] }> {
    return defer(() => {
      this._loading.set(true);
      return forkJoin({
        categories: this.categoryService.getCategories(),
        units: this.unitService.getUnits(),
      }).pipe(
        tap(({ categories, units }) => {
          this._categories.set(categories);
          this._units.set(units);
        }),
        mapApiError<{ categories: Category[]; units: Unit[] }>(),
        finalize(() => this._loading.set(false)),
      );
    });
  }

  // --- Categories ---
  createCategory(payload: { name: string }): Observable<Category> {
    return defer(() => {
      this._saving.set(true);
      return this.categoryService.createCategory(payload).pipe(
        tap((created) => this._categories.update((list) => [...list, created])),
        mapApiError<Category>(),
        finalize(() => this._saving.set(false)),
      );
    });
  }

  updateCategory(id: number, payload: { name: string }): Observable<Category> {
    return defer(() => {
      this._saving.set(true);
      return this.categoryService.updateCategory(id, payload).pipe(
        tap((updated) =>
          this._categories.update((list) =>
            list.map((c) => (c.id === id ? updated : c)),
          ),
        ),
        mapApiError<Category>(),
        finalize(() => this._saving.set(false)),
      );
    });
  }

  deleteCategory(id: number): Observable<void> {
    return this.categoryService.deleteCategory(id).pipe(
      tap(() =>
        this._categories.update((list) => list.filter((c) => c.id !== id)),
      ),
      mapApiError<void>(),
    );
  }

  // --- Units ---
  createUnit(payload: { name: string }): Observable<Unit> {
    return defer(() => {
      this._saving.set(true);
      return this.unitService.createUnit(payload).pipe(
        tap((created) => this._units.update((list) => [...list, created])),
        mapApiError<Unit>(),
        finalize(() => this._saving.set(false)),
      );
    });
  }

  updateUnit(id: number, payload: { name: string }): Observable<Unit> {
    return defer(() => {
      this._saving.set(true);
      return this.unitService.updateUnit(id, payload).pipe(
        tap((updated) =>
          this._units.update((list) =>
            list.map((u) => (u.id === id ? updated : u)),
          ),
        ),
        mapApiError<Unit>(),
        finalize(() => this._saving.set(false)),
      );
    });
  }

  deleteUnit(id: number): Observable<void> {
    return this.unitService.deleteUnit(id).pipe(
      tap(() => this._units.update((list) => list.filter((u) => u.id !== id))),
      mapApiError<void>(),
    );
  }
}
