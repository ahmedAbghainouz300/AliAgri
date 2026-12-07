import { Component, OnInit, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { ButtonModule } from 'primeng/button';
import { DialogModule } from 'primeng/dialog';
import { DropdownModule } from 'primeng/dropdown';
import { InputNumberModule } from 'primeng/inputnumber';
import { ConfirmDialogModule } from 'primeng/confirmdialog';
import { ToastModule } from 'primeng/toast';
import { ConfirmationService, MessageService } from 'primeng/api';
import {
  PurchaseService,
  PurchaseResponse,
} from '../../core/services/purchase.service';
import { ProductService, Product } from '../../core/services/product.service';
import {
  ProviderService,
  Provider,
} from '../../core/services/provider.service';
import { extractApiError } from '../../core/utils/api-error';

interface CartItem {
  productId: number;
  productName: string;
  quantity: number;
  price: number;
}

@Component({
  selector: 'app-purchases',
  standalone: true,
  imports: [
    CommonModule,
    FormsModule,
    ButtonModule,
    DialogModule,
    DropdownModule,
    InputNumberModule,
    ConfirmDialogModule,
    ToastModule,
  ],
  providers: [ConfirmationService, MessageService],
  templateUrl: './purchases.component.html',
  styleUrl: './purchases.component.css',
})
export class PurchasesComponent implements OnInit {
  private purchaseService = inject(PurchaseService);
  private productService = inject(ProductService);
  private providerService = inject(ProviderService);
  private confirmationService = inject(ConfirmationService);
  private messageService = inject(MessageService);

  purchases: PurchaseResponse[] = [];
  loading = true;
  saving = false;

  displayModal = false;
  providers: Provider[] = [];
  products: Product[] = []; // <-- FIXED: Added = []

  selectedProviderId: number | null = null;
  currentItems: CartItem[] = [];

  selectedProductId: number | null = null;
  selectedQuantity: number = 1;
  selectedPrice: number = 0;

  submitted = false;
  toastMessage: string | null = null;
  fieldErrors: Record<string, string> = {};

  page = 1;
  pageSize = 25;
  pageSizeOptions = [10, 25, 50, 100];
  pagedPurchases: PurchaseResponse[] = [];
  totalPages = 1;
  pages: number[] = [];
  rangeStart = 0;
  rangeEnd = 0;

  ngOnInit() {
    this.loadData();
  }

  loadData() {
    this.loading = true;
    this.purchaseService.getPurchases().subscribe({
      next: (data) => {
        this.purchases = data;
        this.loading = false;
        this.page = 1;
        this.refreshPagination();
      },
      error: () => {
        this.loading = false;
        this.messageService.add({
          severity: 'error',
          summary: 'Erreur',
          detail: 'Impossible de charger les achats.',
        });
      },
    });
  }

  private refreshPagination() {
    this.totalPages = Math.max(
      1,
      Math.ceil(this.purchases.length / this.pageSize),
    );
    this.page = Math.min(this.page, this.totalPages);
    const start = (this.page - 1) * this.pageSize;
    this.pagedPurchases = this.purchases.slice(start, start + this.pageSize);
    this.rangeStart = this.purchases.length ? start + 1 : 0;
    this.rangeEnd = start + this.pagedPurchases.length;
    const first = Math.max(1, Math.min(this.page - 2, this.totalPages - 4));
    const last = Math.min(this.totalPages, first + 4);
    this.pages = Array.from({ length: last - first + 1 }, (_, i) => first + i);
  }

  onPageSizeChange(newSize: number) {
    this.pageSize = newSize;
    this.page = 1;
    this.refreshPagination();
  }

  goTo(page: number) {
    this.page = Math.min(Math.max(1, page), this.totalPages);
    this.refreshPagination();
  }

  showModal() {
    this.displayModal = true;
    this.selectedProviderId = null;
    this.currentItems = [];
    this.saving = false;
    this.submitted = false;
    this.toastMessage = null;
    this.fieldErrors = {};

    this.providerService
      .getProviders()
      .subscribe((data) => (this.providers = data));
    this.productService
      .getProducts()
      .subscribe((data) => (this.products = data));
  }

  addItem() {
    if (!this.selectedProductId || this.selectedQuantity <= 0) return;
    const prod = this.products.find((p) => p.id === this.selectedProductId);
    if (!prod) return;
    this.currentItems.push({
      productId: prod.id!,
      productName: prod.name,
      quantity: this.selectedQuantity,
      price: this.selectedPrice,
    });
    this.selectedProductId = null;
    this.selectedQuantity = 1;
    this.selectedPrice = 0;
  }

  removeItem(index: number) {
    this.currentItems.splice(index, 1);
  }

  getTotal(): number {
    return this.currentItems.reduce(
      (acc, item) => acc + item.quantity * item.price,
      0,
    );
  }

  fieldError(name: string): string | null {
    if (this.fieldErrors[name]) return this.fieldErrors[name];
    if (this.submitted && name === 'providerId' && !this.selectedProviderId) {
      return 'Le fournisseur est obligatoire.';
    }
    return null;
  }

  savePurchase() {
    this.submitted = true;
    this.toastMessage = null;
    this.fieldErrors = {};

    if (
      !this.selectedProviderId ||
      this.currentItems.length === 0 ||
      this.saving
    )
      return;
    this.saving = true;

    const request = {
      providerId: this.selectedProviderId,
      items: this.currentItems.map((i) => ({
        productId: i.productId,
        quantity: i.quantity,
        price: i.price,
      })),
    };

    this.purchaseService.createPurchase(request).subscribe({
      next: (newPurchase) => {
        this.saving = false;
        this.purchases.unshift(newPurchase);
        this.displayModal = false;
        this.page = 1;
        this.refreshPagination();
        this.messageService.add({
          severity: 'success',
          summary: 'Succès',
          detail: 'Achat enregistré avec succès.',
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
          life: 8000,
        });
      },
    });
  }

  deletePurchase(purchase: PurchaseResponse) {
    this.confirmationService.confirm({
      message: `Voulez-vous supprimer l'achat #${purchase.id} ? Cette action est définitive.`,
      header: 'Confirmation',
      icon: 'pi pi-exclamation-triangle',
      acceptLabel: 'Supprimer',
      rejectLabel: 'Annuler',
      accept: () => {
        this.purchaseService.deletePurchase(purchase.id).subscribe({
          next: () => {
            this.purchases = this.purchases.filter((p) => p.id !== purchase.id);
            this.refreshPagination();
            this.messageService.add({
              severity: 'success',
              summary: 'Succès',
              detail: 'Achat supprimé.',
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
}
