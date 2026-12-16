import { Component, OnInit, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { ConfirmDialogModule } from 'primeng/confirmdialog';
import { ToastModule } from 'primeng/toast';
import { ConfirmationService, MessageService } from 'primeng/api';
import { Customer } from '../../core/services/customer.service';
import { ApiError } from '../../core/utils/api-error';
import { PaginatedList } from '../../shared/pagination/paginated-list';
import { CustomerRowComponent } from './components/customer-row/customer-row.component';
import { CustomerFormComponent } from './components/customer-form/customer-form.component';
import { DropdownModule } from 'primeng/dropdown';
import {
  EMPTY_CUSTOMER_FORM,
  CustomerFormValues,
} from './components/customer-form/customer-form.rules';
import { CustomersFacade } from './customers.facade';
import { matchesCustomer } from './customers.mappers';

@Component({
  selector: 'app-customers',
  standalone: true,
  imports: [
    CommonModule,
    FormsModule,
    ConfirmDialogModule,
    ToastModule,
    CustomerRowComponent,
    CustomerFormComponent,
    DropdownModule,
  ],
  providers: [ConfirmationService, MessageService, CustomersFacade],
  templateUrl: './customers.component.html',
  styleUrl: './customers.component.css',
})
export class CustomersComponent implements OnInit {
  protected readonly facade = inject(CustomersFacade);
  private readonly messages = inject(MessageService);
  private readonly confirmation = inject(ConfirmationService);

  protected readonly searchText = signal('');

  protected readonly pager = new PaginatedList(this.facade.customers, {
    pageSize: 25,
    filter: () => {
      const search = this.searchText();
      return (c) => matchesCustomer(search, c);
    },
  });

  protected displayModal = false;
  protected isEditing = false;
  protected editingId: number | null = null;
  protected initialValues: CustomerFormValues = { ...EMPTY_CUSTOMER_FORM };
  protected formApiError: ApiError | null = null;

  ngOnInit(): void {
    this.facade.load().subscribe({
      next: () => this.pager.first(),
      error: () =>
        this.messages.add({
          severity: 'error',
          summary: 'Erreur',
          detail: 'Impossible de charger les clients.',
        }),
    });
  }

  protected onSearch(value: string): void {
    this.searchText.set(value);
    this.pager.first();
  }

  protected showAddModal(): void {
    this.isEditing = false;
    this.editingId = null;
    this.initialValues = { ...EMPTY_CUSTOMER_FORM };
    this.formApiError = null;
    this.displayModal = true;
  }

  protected showEditModal(customer: Customer): void {
    this.isEditing = true;
    this.editingId = customer.id ?? null;
    this.initialValues = {
      name: customer.name,
      idCardNumber: customer.idCardNumber,
      address: customer.address,
    };
    this.formApiError = null;
    this.displayModal = true;
  }

  protected onSave(values: CustomerFormValues): void {
    this.formApiError = null;
    const payload = {
      name: values.name.trim(),
      idCardNumber: values.idCardNumber.trim(),
      address: values.address.trim(),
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
          detail: this.isEditing ? 'Client modifié.' : 'Client créé.',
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

  protected confirmDelete(customer: Customer): void {
    this.confirmation.confirm({
      message: `Supprimer le client « ${customer.name} » ? Cette action est définitive.`,
      header: 'Supprimer le client',
      icon: 'pi pi-exclamation-triangle',
      acceptLabel: 'Supprimer',
      rejectLabel: 'Annuler',
      accept: () =>
        this.facade.delete(customer.id!).subscribe({
          next: () =>
            this.messages.add({
              severity: 'success',
              summary: 'Succès',
              detail: 'Client supprimé.',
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
}
