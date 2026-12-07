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
import { SaleService, SaleResponse } from '../../core/services/sale.service';
import {
  ProductService,
  Product,
  StockLot,
} from '../../core/services/product.service';
import {
  CustomerService,
  Customer,
} from '../../core/services/customer.service';
import { extractApiError } from '../../core/utils/api-error';

interface CartItem {
  productId: number;
  productName: string;
  quantity: number;
  price: number;
  maxStock: number;
  allocations: { lotId: number; quantity: number }[];
  purchaseUnitCost: number | null;
}

@Component({
  selector: 'app-sales',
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
  templateUrl: './sales.component.html',
  styleUrl: './sales.component.css',
})
export class SalesComponent implements OnInit {
  private saleService = inject(SaleService);
  private productService = inject(ProductService);
  private customerService = inject(CustomerService);
  private confirmationService = inject(ConfirmationService);
  private messageService = inject(MessageService);

  sales: SaleResponse[] = [];
  loading = true;
  saving = false;

  displayModal = false;
  customers: Customer[] = [];
  products: Product[] = []; // <-- FIXED: Added = []

  selectedCustomerId: number | null = null;
  currentItems: CartItem[] = [];

  selectedProductId: number | null = null;
  selectedQuantity: number = 1;
  selectedPrice: number = 0;
  availableLots: StockLot[] = [];
  selectedLotId: number | null = null;

  submitted = false;
  toastMessage: string | null = null;
  fieldErrors: Record<string, string> = {};

  // Pagination
  page = 1;
  pageSize = 25;
  pageSizeOptions = [10, 25, 50, 100];
  pagedSales: SaleResponse[] = [];
  totalPages = 1;
  pages: number[] = [];
  rangeStart = 0;
  rangeEnd = 0;

  ngOnInit() {
    this.loadData();
  }

  loadData() {
    this.loading = true;
    this.saleService.getSales().subscribe({
      next: (data) => {
        this.sales = data;
        this.loading = false;
        this.page = 1;
        this.refreshPagination();
      },
      error: () => {
        this.loading = false;
        this.messageService.add({
          severity: 'error',
          summary: 'Erreur',
          detail: 'Impossible de charger les ventes.',
        });
      },
    });
  }

  private refreshPagination() {
    this.totalPages = Math.max(1, Math.ceil(this.sales.length / this.pageSize));
    this.page = Math.min(this.page, this.totalPages);
    const start = (this.page - 1) * this.pageSize;
    this.pagedSales = this.sales.slice(start, start + this.pageSize);
    this.rangeStart = this.sales.length ? start + 1 : 0;
    this.rangeEnd = start + this.pagedSales.length;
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
    this.selectedCustomerId = null;
    this.currentItems = [];
    this.availableLots = [];
    this.selectedLotId = null;
    this.saving = false;
    this.submitted = false;
    this.toastMessage = null;
    this.fieldErrors = {};

    this.customerService
      .getCustomers()
      .subscribe((data) => (this.customers = data));
    this.productService
      .getProducts()
      .subscribe((data) => (this.products = data));
  }

  onProductChange(productId: number | null) {
    this.availableLots = [];
    this.selectedLotId = null;
    if (!productId) return;
    this.productService.getAvailableStock(productId).subscribe({
      next: (stock) => {
        this.availableLots = [...stock.lots].sort((a, b) => {
          if (a.unitCost == null) return 1;
          if (b.unitCost == null) return -1;
          return a.unitCost - b.unitCost;
        });
        if (this.availableLots.length === 1) {
          this.selectedLotId = this.availableLots[0].id;
        }
      },
      error: () =>
        this.messageService.add({
          severity: 'error',
          summary: 'Erreur',
          detail: 'Impossible de charger les lots disponibles.',
        }),
    });
  }

  addItem() {
    if (
      !this.selectedProductId ||
      !this.selectedLotId ||
      this.selectedQuantity <= 0
    ) {
      this.messageService.add({
        severity: 'warn',
        summary: 'Lot requis',
        detail: 'Sélectionnez un lot et une quantité.',
        life: 5000,
      });
      return;
    }

    const prod = this.products.find((p) => p.id === this.selectedProductId);
    if (!prod) return;

    const alreadyInCart = this.currentItems
      .filter((i) => i.productId === prod.id)
      .reduce((sum, i) => sum + i.quantity, 0);
    if (alreadyInCart + this.selectedQuantity > prod.stockQuantity) {
      this.messageService.add({
        severity: 'error',
        summary: 'Stock Insuffisant',
        detail: `Il ne reste que ${prod.stockQuantity} unité(s) de "${prod.name}".`,
        life: 6000,
      });
      return;
    }

    const lot = this.availableLots.find((l) => l.id === this.selectedLotId);
    const alreadyAllocated = this.currentItems
      .flatMap((item) => item.allocations)
      .filter((a) => a.lotId === this.selectedLotId)
      .reduce((sum, a) => sum + a.quantity, 0);
    if (
      !lot ||
      lot.remainingQuantity < alreadyAllocated + this.selectedQuantity
    ) {
      this.messageService.add({
        severity: 'error',
        summary: 'Lot insuffisant',
        detail: `Le lot sélectionné contient ${lot?.remainingQuantity ?? 0} unité(s).`,
        life: 6000,
      });
      return;
    }

    this.currentItems.push({
      productId: prod.id!,
      productName: prod.name,
      quantity: this.selectedQuantity,
      price: this.selectedPrice,
      maxStock: prod.stockQuantity,
      allocations: [{ lotId: lot.id, quantity: this.selectedQuantity }],
      purchaseUnitCost: lot.unitCost,
    });

    this.selectedProductId = null;
    this.selectedQuantity = 1;
    this.selectedPrice = 0;
    this.selectedLotId = null;
    this.availableLots = [];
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
    if (this.submitted && name === 'customerId' && !this.selectedCustomerId) {
      return 'Le client est obligatoire.';
    }
    return null;
  }

  saveSale() {
    this.submitted = true;
    this.toastMessage = null;
    this.fieldErrors = {};

    if (
      !this.selectedCustomerId ||
      this.currentItems.length === 0 ||
      this.saving
    )
      return;
    this.saving = true;

    const request = {
      customerId: this.selectedCustomerId,
      items: this.currentItems.map((i) => ({
        productId: i.productId,
        quantity: i.quantity,
        price: i.price,
        allocations: i.allocations,
      })),
    };

    this.saleService.createSale(request).subscribe({
      next: (newSale) => {
        this.saving = false;
        this.sales.unshift(newSale);
        this.displayModal = false;
        this.page = 1;
        this.refreshPagination();
        this.messageService.add({
          severity: 'success',
          summary: 'Succès',
          detail: 'Vente enregistrée avec succès.',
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

  deleteSale(sale: SaleResponse) {
    this.confirmationService.confirm({
      message: `Supprimer la vente #${sale.id} ? Cette action réintégrera le stock.`,
      header: 'Supprimer la vente',
      icon: 'pi pi-exclamation-triangle',
      acceptLabel: 'Supprimer',
      rejectLabel: 'Annuler',
      accept: () => {
        this.saleService.deleteSale(sale.id).subscribe({
          next: () => {
            this.sales = this.sales.filter((s) => s.id !== sale.id);
            this.refreshPagination();
            this.messageService.add({
              severity: 'success',
              summary: 'Succès',
              detail: 'Vente supprimée.',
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
