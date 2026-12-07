import { Component, OnInit, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import {
  ProductRowComponent,
  StockStatus,
  STATUS_LABELS,
  getStockStatus,
} from './components/product-row/product-row.component';
import { ButtonModule } from 'primeng/button';
import { DialogModule } from 'primeng/dialog';
import { InputTextModule } from 'primeng/inputtext';
import { DropdownModule } from 'primeng/dropdown';
import { ConfirmDialogModule } from 'primeng/confirmdialog';
import { ToastModule } from 'primeng/toast';
import { ConfirmationService, MessageService } from 'primeng/api';
import {
  ProductService,
  Product,
  Category,
  Unit,
} from '../../core/services/product.service';
import { CategoryService } from '../../core/services/category.service';
import { UnitService } from '../../core/services/unit.service';
import { extractApiError } from '../../core/utils/api-error';

type StatusFilter = 'all' | StockStatus;
type SortKey = 'name' | 'stock';

interface ProductForm {
  name: string;
  licenseNumber: string;
  unitId: number | null;
  categoryId: number | null;
  stockQuantity: number | null;
}

interface SummaryCard {
  key: StatusFilter;
  label: string;
  icon: string;
  tone: 'blue' | 'green' | 'orange' | 'red';
  count: number;
}

const EMPTY_FORM: ProductForm = {
  name: '',
  licenseNumber: '',
  unitId: null,
  categoryId: null,
  stockQuantity: 0,
};

@Component({
  selector: 'app-products',
  standalone: true,
  imports: [
    CommonModule,
    FormsModule,
    ProductRowComponent,
    ButtonModule,
    DialogModule,
    InputTextModule,
    DropdownModule,
    ConfirmDialogModule,
    ToastModule,
  ],
  providers: [ConfirmationService, MessageService],
  templateUrl: './products.component.html',
  styleUrl: './products.component.css',
})
export class ProductsComponent implements OnInit {
  private productService = inject(ProductService);
  private categoryService = inject(CategoryService);
  private unitService = inject(UnitService);
  private confirmationService = inject(ConfirmationService);
  private messageService = inject(MessageService);

  readonly pageSize = 10;

  products: Product[] = [];
  categories: Category[] = [];
  units: Unit[] = [];
  loading = true;
  loadError = false;

  searchText = '';
  statusFilter: StatusFilter = 'all';
  categoryFilter: number | null = null;
  sortKey: SortKey = 'name';
  sortDir: 'asc' | 'desc' = 'asc';
  page = 1;

  summary: SummaryCard[] = [];
  filtered: Product[] = [];
  paged: Product[] = [];
  pages: number[] = [];
  totalPages = 1;
  rangeStart = 0;
  rangeEnd = 0;

  displayModal = false;
  isEditing = false;
  editingId: number | null = null;
  newProduct: ProductForm = { ...EMPTY_FORM };
  submitted = false;
  saving = false;

  /** Backend-provided errors for the dialog, cleared on each submit. */
  toastMessage: string | null = null;
  fieldErrors: Record<string, string> = {};

  ngOnInit() {
    this.loadProducts(true);
    this.loadDropdowns();
  }

  loadProducts(showSkeleton = false) {
    if (showSkeleton) {
      this.loading = true;
      this.loadError = false;
    }
    this.productService.getProducts().subscribe({
      next: (data) => {
        this.products = data;
        this.loading = false;
        this.loadError = false;
        this.refresh();
      },
      error: () => {
        this.loading = false;
        if (showSkeleton) this.loadError = true;
        this.messageService.add({
          severity: 'error',
          summary: 'Erreur',
          detail: 'Impossible de charger les produits.',
        });
      },
    });
  }

  loadDropdowns() {
    this.categoryService.getCategories().subscribe({
      next: (data) => (this.categories = data),
      error: () =>
        this.messageService.add({
          severity: 'error',
          summary: 'Erreur',
          detail: 'Impossible de charger les catégories.',
        }),
    });
    this.unitService.getUnits().subscribe({
      next: (data) => (this.units = data),
      error: () =>
        this.messageService.add({
          severity: 'error',
          summary: 'Erreur',
          detail: 'Impossible de charger les unités.',
        }),
    });
  }

  onSearch(value: string) {
    this.searchText = value;
    this.page = 1;
    this.refresh();
  }

  setStatus(key: StatusFilter) {
    this.statusFilter =
      this.statusFilter === key && key !== 'all' ? 'all' : key;
    this.page = 1;
    this.refresh();
  }

  setCategory(id: number | null) {
    this.categoryFilter = id ?? null;
    this.page = 1;
    this.refresh();
  }

  resetFilters() {
    this.searchText = '';
    this.statusFilter = 'all';
    this.categoryFilter = null;
    this.page = 1;
    this.refresh();
  }

  get hasFilters(): boolean {
    return (
      !!this.searchText.trim() ||
      this.statusFilter !== 'all' ||
      this.categoryFilter !== null
    );
  }

  sortBy(key: SortKey) {
    if (this.sortKey === key) {
      this.sortDir = this.sortDir === 'asc' ? 'desc' : 'asc';
    } else {
      this.sortKey = key;
      this.sortDir = 'asc';
    }
    this.refresh();
  }

  sortIcon(key: SortKey): string {
    if (this.sortKey !== key) return 'pi-sort-alt';
    return this.sortDir === 'asc' ? 'pi-arrow-up' : 'pi-arrow-down';
  }

  goTo(page: number) {
    this.page = Math.min(Math.max(1, page), this.totalPages);
    this.refresh();
  }

  private refresh() {
    const count = (s: StockStatus) =>
      this.products.filter((p) => getStockStatus(p.stockQuantity) === s).length;

    this.summary = [
      {
        key: 'all',
        label: 'Total produits',
        icon: 'pi-box',
        tone: 'blue',
        count: this.products.length,
      },
      {
        key: 'success',
        label: 'Disponibles',
        icon: 'pi-check-circle',
        tone: 'green',
        count: count('success'),
      },
      {
        key: 'warning',
        label: 'Stock faible',
        icon: 'pi-exclamation-triangle',
        tone: 'orange',
        count: count('warning'),
      },
      {
        key: 'danger',
        label: 'En rupture',
        icon: 'pi-times-circle',
        tone: 'red',
        count: count('danger'),
      },
    ];

    const q = this.searchText.trim().toLowerCase();
    const dir = this.sortDir === 'asc' ? 1 : -1;

    this.filtered = this.products
      .filter(
        (p) =>
          (!q ||
            p.name.toLowerCase().includes(q) ||
            (p.licenseNumber ?? '').toLowerCase().includes(q)) &&
          (this.categoryFilter === null ||
            p.categoryId === this.categoryFilter) &&
          (this.statusFilter === 'all' ||
            getStockStatus(p.stockQuantity) === this.statusFilter),
      )
      .sort((a, b) =>
        this.sortKey === 'name'
          ? a.name.localeCompare(b.name, 'fr') * dir
          : (a.stockQuantity - b.stockQuantity) * dir,
      );

    this.totalPages = Math.max(
      1,
      Math.ceil(this.filtered.length / this.pageSize),
    );
    this.page = Math.min(this.page, this.totalPages);

    const start = (this.page - 1) * this.pageSize;
    this.paged = this.filtered.slice(start, start + this.pageSize);
    this.rangeStart = this.filtered.length ? start + 1 : 0;
    this.rangeEnd = start + this.paged.length;

    const first = Math.max(1, Math.min(this.page - 2, this.totalPages - 4));
    const last = Math.min(this.totalPages, first + 4);
    this.pages = Array.from({ length: last - first + 1 }, (_, i) => first + i);
  }

  categoryName(id: number | null | undefined): string {
    return this.categories.find((c) => c.id === id)?.name ?? '';
  }

  unitName(p: Product): string {
    return (
      (p as any).unit ?? this.units.find((u) => u.id === p.unitId)?.name ?? ''
    );
  }

  showAddModal() {
    this.isEditing = false;
    this.editingId = null;
    this.newProduct = { ...EMPTY_FORM };
    this.submitted = false;
    this.toastMessage = null;
    this.fieldErrors = {};
    this.displayModal = true;
  }

  showEditModal(product: Product) {
    this.isEditing = true;
    this.editingId = product.id ?? null;
    this.newProduct = {
      name: product.name,
      licenseNumber: product.licenseNumber,
      unitId: product.unitId ?? null,
      categoryId: product.categoryId ?? null,
      stockQuantity: product.stockQuantity,
    };
    this.submitted = false;
    this.toastMessage = null;
    this.fieldErrors = {};
    this.displayModal = true;
  }

  get licenseDuplicate(): boolean {
    const lic = this.newProduct.licenseNumber.trim().toLowerCase();
    return (
      !!lic &&
      this.products.some(
        (p) =>
          (p.licenseNumber ?? '').trim().toLowerCase() === lic &&
          p.id !== this.editingId,
      )
    );
  }

  // Local validation (fast feedback, before the network)
  get errors() {
    const f = this.newProduct;
    return {
      name: !f.name.trim(),
      licenseNumber: !f.licenseNumber.trim(),
      categoryId: f.categoryId === null || f.categoryId === undefined,
      unitId: f.unitId === null || f.unitId === undefined,
      stockQuantity:
        f.stockQuantity === null ||
        f.stockQuantity === undefined ||
        f.stockQuantity < 0,
    };
  }

  get hasErrors(): boolean {
    const e = this.errors;
    return (
      e.name || e.licenseNumber || e.categoryId || e.unitId || e.stockQuantity || this.licenseDuplicate
    );
  }

  /** Backend message wins if present, otherwise fall back to the local check */
  fieldError(name: string): string | null {
    // 1. Backend error
    if (this.fieldErrors[name]) {
      return this.fieldErrors[name];
    }

    // 2. Frontend fallback (only if submitted)
    if (this.submitted) {
      if (name === 'name' && this.errors.name) return 'Le nom du produit est obligatoire.';
      if (name === 'licenseNumber' && this.errors.licenseNumber) return 'Le numéro de licence est obligatoire.';
      if (name === 'categoryId' && this.errors.categoryId) return 'Choisissez une catégorie.';
      if (name === 'unitId' && this.errors.unitId) return 'Choisissez une unité.';
      if (name === 'stockQuantity' && this.errors.stockQuantity) return 'Saisissez une quantité positive ou nulle.';
    }

    return null;
  }

  saveProduct() {
    this.submitted = true;
    this.toastMessage = null;
    this.fieldErrors = {};

    if (this.hasErrors || this.saving) return;

    const f = this.newProduct;
    const payload: any = {
      name: f.name.trim(),
      licenseNumber: f.licenseNumber.trim(),
      unitId: f.unitId,
      categoryId: f.categoryId,
      stockQuantity: Number(f.stockQuantity),
    };

    const editing = this.isEditing && this.editingId !== null;
    const request = editing
      ? this.productService.updateProduct(this.editingId as number, payload)
      : this.productService.createProduct(payload);

    this.saving = true;
    request.subscribe({
      next: () => {
        this.saving = false;
        this.displayModal = false;
        this.loadProducts();
        this.messageService.add({
          severity: 'success',
          summary: 'Succès',
          detail: editing ? 'Produit modifié.' : 'Produit créé.',
        });
      },
      error: (err) => {
        this.saving = false;
        const apiError = extractApiError(err);
        this.toastMessage = apiError.message;
        this.fieldErrors = apiError.fields;
        this.messageService.add({
          severity: 'error',
          summary: 'Erreur',
          detail: apiError.message,
        });
      },
    });
  }

  confirmDelete(product: Product) {
    this.confirmationService.confirm({
      message: `Supprimer le produit « ${product.name} » ? Cette action est définitive.`,
      header: 'Supprimer le produit',
      icon: 'pi pi-exclamation-triangle',
      acceptLabel: 'Supprimer',
      rejectLabel: 'Annuler',
      accept: () => {
        this.productService.deleteProduct(product.id!).subscribe({
          next: () => {
            this.products = this.products.filter((p) => p.id !== product.id);
            this.refresh();
            this.messageService.add({
              severity: 'success',
              summary: 'Succès',
              detail: 'Produit supprimé.',
            });
          },
          error: (err) => {
            const apiError = extractApiError(err);
            this.messageService.add({
              severity: 'error',
              summary: 'Erreur',
              detail: apiError.message,
            });
          },
        });
      },
    });
  }

  exportCsv() {
    if (!this.filtered.length) return;

    const esc = (v: unknown) => `"${String(v ?? '').replace(/"/g, '""')}"`;
    const rows: unknown[][] = [
      ['Produit', 'Licence', 'Catégorie', 'Quantité', 'Unité', 'Statut'],
      ...this.filtered.map((p) => [
        p.name,
        p.licenseNumber,
        this.categoryName(p.categoryId),
        p.stockQuantity,
        this.unitName(p),
        STATUS_LABELS[getStockStatus(p.stockQuantity)],
      ]),
    ];

    const csv = '\uFEFF' + rows.map((r) => r.map(esc).join(';')).join('\r\n');
    const url = URL.createObjectURL(
      new Blob([csv], { type: 'text/csv;charset=utf-8' }),
    );
    const a = document.createElement('a');
    a.href = url;
    a.download = `produits-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  }
}