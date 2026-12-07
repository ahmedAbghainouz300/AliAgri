import { Component, OnInit, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { CustomerRowComponent } from './components/customer-row/customer-row.component';
import { ButtonModule } from 'primeng/button';
import { DialogModule } from 'primeng/dialog';
import { InputTextModule } from 'primeng/inputtext';
import { ConfirmDialogModule } from 'primeng/confirmdialog';
import { ToastModule } from 'primeng/toast';
import { ConfirmationService, MessageService } from 'primeng/api';
import {
  CustomerService,
  Customer,
} from '../../core/services/customer.service';
import { DropdownModule } from 'primeng/dropdown';
import { extractApiError } from '../../core/utils/api-error';

@Component({
  selector: 'app-customers',
  standalone: true,
  imports: [
    CommonModule,
    FormsModule,
    CustomerRowComponent,
    ButtonModule,
    DialogModule,
    InputTextModule,
    ConfirmDialogModule,
    ToastModule,
    DropdownModule,
  ],
  providers: [ConfirmationService, MessageService],
  templateUrl: './customers.component.html',
  styleUrl: './customers.component.css',
})
export class CustomersComponent implements OnInit {
  private customerService = inject(CustomerService);
  private confirmationService = inject(ConfirmationService);
  private messageService = inject(MessageService);

  searchText: string = '';
  customers: Customer[] = [];
  loading = true;
  saving = false;

  displayModal: boolean = false;
  isEditing: boolean = false;
  newCustomer: Customer = { name: '', idCardNumber: '', address: '' };
  editingId: number | null = null;

  submitted = false;
  toastMessage: string | null = null;
  fieldErrors: Record<string, string> = {};

  // --- Pagination State ---
  page = 1;
  pageSize = 25;
  pageSizeOptions = [10, 25, 50, 100];
  filteredCustomersList: Customer[] = [];
  pagedCustomers: Customer[] = [];
  totalPages = 1;
  pages: number[] = [];
  rangeStart = 0;
  rangeEnd = 0;

  ngOnInit() {
    this.loadCustomers();
  }

  loadCustomers() {
    this.loading = true;
    this.customerService.getCustomers().subscribe({
      next: (data) => {
        this.customers = data;
        this.loading = false;
        this.page = 1;
        this.refreshPagination();
      },
      error: () => {
        this.loading = false;
        this.messageService.add({
          severity: 'error',
          summary: 'Erreur',
          detail: 'Impossible de charger les clients.',
        });
      },
    });
  }

  onSearch() {
    this.page = 1;
    this.refreshPagination();
  }

  private refreshPagination() {
    const q = this.searchText.trim().toLowerCase();

    // 1. Filter the full list
    this.filteredCustomersList = this.customers.filter(
      (c) =>
        !q ||
        c.name.toLowerCase().includes(q) ||
        (c.idCardNumber && c.idCardNumber.toLowerCase().includes(q)),
    );

    // 2. Recalculate pages
    this.totalPages = Math.max(
      1,
      Math.ceil(this.filteredCustomersList.length / this.pageSize),
    );
    this.page = Math.min(this.page, this.totalPages);

    // 3. Slice the current page
    const start = (this.page - 1) * this.pageSize;
    this.pagedCustomers = this.filteredCustomersList.slice(
      start,
      start + this.pageSize,
    );
    this.rangeStart = this.filteredCustomersList.length ? start + 1 : 0;
    this.rangeEnd = start + this.pagedCustomers.length;

    // 4. Update page numbers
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

  showAddModal() {
    this.isEditing = false;
    this.editingId = null;
    this.newCustomer = { name: '', idCardNumber: '', address: '' };
    this.submitted = false;
    this.toastMessage = null;
    this.fieldErrors = {};
    this.displayModal = true;
  }

  showEditModal(customer: Customer) {
    this.isEditing = true;
    this.editingId = customer.id!;
    this.newCustomer = { ...customer };
    this.submitted = false;
    this.toastMessage = null;
    this.fieldErrors = {};
    this.displayModal = true;
  }

  // --- Validation Logic ---
  get customerDuplicate(): boolean {
    const name = this.newCustomer.name.trim().toLowerCase();
    return (
      !!name &&
      this.customers.some(
        (c) => c.name.trim().toLowerCase() === name && c.id !== this.editingId,
      )
    );
  }

  get errors() {
    return {
      name: !this.newCustomer.name.trim() || this.customerDuplicate,
    };
  }

  get hasErrors(): boolean {
    return this.errors.name;
  }

  fieldError(name: string): string | null {
    if (this.fieldErrors[name]) return this.fieldErrors[name];
    if (this.submitted && name === 'name') {
      if (!this.newCustomer.name.trim())
        return 'Le nom du client est obligatoire.';
      if (this.customerDuplicate) return 'Un client porte déjà ce nom.';
    }
    return null;
  }

  saveCustomer() {
    this.submitted = true;
    this.toastMessage = null;
    this.fieldErrors = {};

    if (this.hasErrors || this.saving) return;
    this.saving = true;

    if (this.isEditing && this.editingId) {
      this.customerService
        .updateCustomer(this.editingId, this.newCustomer)
        .subscribe({
          next: (updated) => {
            this.saving = false;
            const index = this.customers.findIndex(
              (c) => c.id === this.editingId,
            );
            if (index !== -1) this.customers[index] = updated;
            this.displayModal = false;
            this.refreshPagination();
            this.messageService.add({
              severity: 'success',
              summary: 'Succès',
              detail: 'Client modifié.',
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
    } else {
      this.customerService.createCustomer(this.newCustomer).subscribe({
        next: (saved) => {
          this.saving = false;
          this.customers.push(saved);
          this.displayModal = false;
          this.page = 1;
          this.refreshPagination();
          this.messageService.add({
            severity: 'success',
            summary: 'Succès',
            detail: 'Client créé.',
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
  }

  confirmDelete(customer: Customer) {
    this.confirmationService.confirm({
      message: `Supprimer le client « ${customer.name} » ? Cette action est définitive.`,
      header: 'Supprimer le client',
      icon: 'pi pi-exclamation-triangle',
      acceptLabel: 'Supprimer',
      rejectLabel: 'Annuler',
      accept: () => {
        this.customerService.deleteCustomer(customer.id!).subscribe({
          next: () => {
            this.customers = this.customers.filter((c) => c.id !== customer.id);
            this.refreshPagination();
            this.messageService.add({
              severity: 'success',
              summary: 'Succès',
              detail: 'Client supprimé.',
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
