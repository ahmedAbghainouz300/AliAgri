import { Component, OnInit, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { DropdownModule } from 'primeng/dropdown';
import { ConfirmDialogModule } from 'primeng/confirmdialog';
import { ToastModule } from 'primeng/toast';
import { ConfirmationService, MessageService } from 'primeng/api';
import { Provider } from '../../core/services/provider.service';
import { ApiError } from '../../core/utils/api-error';
import { PaginatedList } from '../../shared/pagination/paginated-list';
import { ProviderRowComponent } from './components/provider-row/provider-row.component';
import { ProviderFormComponent } from './components/provider-form/provider-form.component';
import {
  EMPTY_PROVIDER_FORM,
  ProviderFormValues,
} from './components/provider-form/provider-form.rules';
import { ProvidersFacade } from './providers.facade';
import { matchesProvider } from './providers.mappers';

@Component({
  selector: 'app-providers',
  standalone: true,
  imports: [
    CommonModule,
    FormsModule,
    DropdownModule,
    ConfirmDialogModule,
    ToastModule,
    ProviderRowComponent,
    ProviderFormComponent,
  ],
  providers: [ConfirmationService, MessageService, ProvidersFacade],
  templateUrl: './providers.component.html',
  styleUrl: './providers.component.css',
})
export class ProvidersComponent implements OnInit {
  protected readonly facade = inject(ProvidersFacade);
  private readonly messages = inject(MessageService);
  private readonly confirmation = inject(ConfirmationService);

  protected readonly searchText = signal('');

  protected readonly pager = new PaginatedList(this.facade.providers, {
    pageSize: 25,
    filter: () => {
      const search = this.searchText();
      return (p) => matchesProvider(search, p);
    },
  });

  protected displayModal = false;
  protected isEditing = false;
  protected editingId: number | null = null;
  protected initialValues: ProviderFormValues = { ...EMPTY_PROVIDER_FORM };
  protected formApiError: ApiError | null = null;

  ngOnInit(): void {
    this.facade.load().subscribe({
      next: () => this.pager.first(),
      error: () =>
        this.messages.add({
          severity: 'error',
          summary: 'Erreur',
          detail: 'Impossible de charger les fournisseurs.',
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
    this.initialValues = { ...EMPTY_PROVIDER_FORM };
    this.formApiError = null;
    this.displayModal = true;
  }

  protected showEditModal(provider: Provider): void {
    this.isEditing = true;
    this.editingId = provider.id ?? null;
    this.initialValues = {
      name: provider.name,
      phone: provider.phone,
    };
    this.formApiError = null;
    this.displayModal = true;
  }

  protected onSave(values: ProviderFormValues): void {
    this.formApiError = null;
    const payload = {
      name: values.name.trim(),
      phone: values.phone.trim(),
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
          detail: this.isEditing ? 'Fournisseur modifié.' : 'Fournisseur créé.',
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

  protected confirmDelete(provider: Provider): void {
    this.confirmation.confirm({
      message: `Supprimer le fournisseur « ${provider.name} » ?`,
      header: 'Supprimer',
      icon: 'pi pi-exclamation-triangle',
      acceptLabel: 'Supprimer',
      rejectLabel: 'Annuler',
      accept: () =>
        this.facade.delete(provider.id!).subscribe({
          next: () =>
            this.messages.add({
              severity: 'success',
              summary: 'Succès',
              detail: 'Fournisseur supprimé.',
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
