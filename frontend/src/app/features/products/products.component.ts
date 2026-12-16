import { Component, OnInit, inject, signal, computed } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { DropdownModule } from 'primeng/dropdown';
import { ConfirmDialogModule } from 'primeng/confirmdialog';
import { ToastModule } from 'primeng/toast';
import { ConfirmationService, MessageService } from 'primeng/api';
import { Product } from '../../core/services/product.service';
import { PaginatedList } from '../../shared/pagination/paginated-list';
import { ProductRowComponent } from './components/product-row/product-row.component';
import { ProductFormComponent } from './components/product-form/product-form.component';
import {
  EMPTY_PRODUCT_FORM,
  ProductFormValues,
} from './components/product-form/product-form.rules';
import { ProductsFacade } from './products.facade';
import {
  StatusFilter,
  SortKey,
  buildCsv,
  buildSummary,
  compareProducts,
  matchesProduct,
} from './products.mappers';
import { ApiError } from '../../core/utils/map-api-error';

@Component({
  selector: 'app-products',
  standalone: true,
  imports: [
    CommonModule,
    FormsModule,
    DropdownModule,
    ConfirmDialogModule,
    ToastModule,
    ProductRowComponent,
    ProductFormComponent,
  ],
  providers: [ConfirmationService, MessageService, ProductsFacade],
  templateUrl: './products.component.html',
  styleUrl: './products.component.css',
})
export class ProductsComponent implements OnInit {
  protected readonly facade = inject(ProductsFacade);
  private readonly messages = inject(MessageService);
  private readonly confirmation = inject(ConfirmationService);

  protected readonly searchText = signal('');
  protected readonly statusFilter = signal<StatusFilter>('all');
  protected readonly categoryFilter = signal<number | null>(null);
  protected readonly sortKey = signal<SortKey>('name');
  protected readonly sortDir = signal<'asc' | 'desc'>('asc');

  protected readonly summary = computed(() =>
    buildSummary(this.facade.products()),
  );

  protected readonly pager = new PaginatedList(this.facade.products, {
    pageSize: 10,
    filter: () => {
      const f = {
        search: this.searchText(),
        status: this.statusFilter(),
        categoryId: this.categoryFilter(),
      };
      return (p) => matchesProduct(f, p);
    },
    sort: () => compareProducts(this.sortKey(), this.sortDir()),
  });

  protected displayModal = false;
  protected isEditing = false;
  protected editingId: number | null = null;
  protected initialValues: ProductFormValues = { ...EMPTY_PRODUCT_FORM };
  protected formApiError: ApiError | null = null;

  protected readonly hasFilters = computed(
    () =>
      !!this.searchText().trim() ||
      this.statusFilter() !== 'all' ||
      this.categoryFilter() !== null,
  );

  ngOnInit(): void {
    this.facade.load().subscribe({
      next: () => this.pager.first(),
      error: () =>
        this.messages.add({
          severity: 'error',
          summary: 'Erreur',
          detail: 'Impossible de charger les produits.',
        }),
    });
    this.facade.loadLookups();
  }

  protected onSearch(value: string): void {
    this.searchText.set(value);
    this.pager.first();
  }

  protected setStatus(key: StatusFilter): void {
    this.statusFilter.update((current) =>
      current === key && key !== 'all' ? 'all' : key,
    );
    this.pager.first();
  }

  protected setCategory(id: number | null): void {
    this.categoryFilter.set(id ?? null);
    this.pager.first();
  }

  protected resetFilters(): void {
    this.searchText.set('');
    this.statusFilter.set('all');
    this.categoryFilter.set(null);
    this.pager.first();
  }

  protected sortBy(key: SortKey): void {
    if (this.sortKey() === key) {
      this.sortDir.update((d) => (d === 'asc' ? 'desc' : 'asc'));
    } else {
      this.sortKey.set(key);
      this.sortDir.set('asc');
    }
  }

  protected sortIcon(key: SortKey): string {
    if (this.sortKey() !== key) return 'pi-sort-alt';
    return this.sortDir() === 'asc' ? 'pi-arrow-up' : 'pi-arrow-down';
  }

  protected categoryName(id: number | null | undefined): string {
    return this.facade.categories().find((c) => c.id === id)?.name ?? '';
  }

  protected unitName(p: Product): string {
    return (
      (p as any).unit ?? this.facade.unitLookup().get(p.unitId ?? -1) ?? ''
    );
  }

  protected showAddModal(): void {
    this.isEditing = false;
    this.editingId = null;
    this.initialValues = { ...EMPTY_PRODUCT_FORM };
    this.formApiError = null;
    this.displayModal = true;
  }

  protected showEditModal(product: Product): void {
    this.isEditing = true;
    this.editingId = product.id ?? null;
    this.initialValues = {
      name: product.name,
      licenseNumber: product.licenseNumber,
      unitId: product.unitId ?? null,
      categoryId: product.categoryId ?? null,
      stockQuantity: product.stockQuantity,
    };
    this.formApiError = null;
    this.displayModal = true;
  }

  protected onSave(values: ProductFormValues): void {
    this.formApiError = null;
    const payload = {
      name: values.name.trim(),
      licenseNumber: values.licenseNumber.trim(),
      unitId: values.unitId!,
      categoryId: values.categoryId!,
      stockQuantity: Number(values.stockQuantity),
    };

    const request =
      this.isEditing && this.editingId !== null
        ? this.facade.update(this.editingId, payload)
        : this.facade.create(payload);

    request.subscribe({
      next: () => {
        this.displayModal = false;
        this.pager.first();
        this.messages.add({
          severity: 'success',
          summary: 'Succès',
          detail: this.isEditing ? 'Produit modifié.' : 'Produit créé.',
        });
      },
      error: (err: ApiError) => {
        this.formApiError = err;
        this.messages.add({
          severity: 'error',
          summary: 'Erreur',
          detail: err.message,
        });
      },
    });
  }

  protected confirmDelete(product: Product): void {
    this.confirmation.confirm({
      message: `Supprimer le produit « ${product.name} » ? Cette action est définitive.`,
      header: 'Supprimer le produit',
      icon: 'pi pi-exclamation-triangle',
      acceptLabel: 'Supprimer',
      rejectLabel: 'Annuler',
      accept: () =>
        this.facade.delete(product.id!).subscribe({
          next: () =>
            this.messages.add({
              severity: 'success',
              summary: 'Succès',
              detail: 'Produit supprimé.',
            }),
          error: (err: ApiError) =>
            this.messages.add({
              severity: 'error',
              summary: 'Erreur',
              detail: err.message,
            }),
        }),
    });
  }

  protected exportCsv(): void {
    const items = this.pager.items();
    if (!items.length) return;

    const blob = buildCsv(
      items,
      this.facade.categories(),
      this.facade.units(),
      (p) => this.unitName(p),
    );
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `produits-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  }
}
