import { Component, OnInit, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { ButtonModule } from 'primeng/button';
import { DialogModule } from 'primeng/dialog';
import { InputTextModule } from 'primeng/inputtext';
import { ConfirmDialogModule } from 'primeng/confirmdialog';
import { ToastModule } from 'primeng/toast';
import { ConfirmationService, MessageService } from 'primeng/api';
import {
  ProviderService,
  Provider,
} from '../../core/services/provider.service';
import { extractApiError } from '../../core/utils/api-error';
import { ProviderRowComponent } from './components/provider-row/provider-row.component';
import { DropdownModule } from 'primeng/dropdown';

@Component({
  selector: 'app-providers',
  standalone: true,
  imports: [
    CommonModule,
    FormsModule,
    ButtonModule,
    DialogModule,
    InputTextModule,
    ConfirmDialogModule,
    ToastModule,
    ProviderRowComponent,
    DropdownModule,
  ],
  providers: [ConfirmationService, MessageService],
  templateUrl: './providers.component.html',
  styleUrl: './providers.component.css',
})
export class ProvidersComponent implements OnInit {
  private providerService = inject(ProviderService);
  private confirmationService = inject(ConfirmationService);
  private messageService = inject(MessageService);

  searchText = '';
  providers: Provider[] = [];
  loading = true;
  saving = false;

  displayModal = false;
  isEditing = false;
  editingId: number | null = null;
  newProvider: Provider = { name: '', phone: '' };

  submitted = false;
  toastMessage: string | null = null;
  fieldErrors: Record<string, string> = {};

  // --- Pagination State ---
  page = 1;
  pageSize = 25;
  pageSizeOptions = [10, 25, 50, 100];
  filteredProvidersList: Provider[] = [];
  pagedProviders: Provider[] = [];
  totalPages = 1;
  pages: number[] = [];
  rangeStart = 0;
  rangeEnd = 0;

  ngOnInit() {
    this.loadProviders();
  }

  loadProviders() {
    this.loading = true;
    this.providerService.getProviders().subscribe({
      next: (data) => {
        this.providers = data;
        this.loading = false;
        this.page = 1;
        this.refreshPagination();
      },
      error: () => {
        this.loading = false;
        this.messageService.add({
          severity: 'error',
          summary: 'Erreur',
          detail: 'Impossible de charger les fournisseurs.',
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
    this.filteredProvidersList = this.providers.filter(
      (p) => !q || p.name.toLowerCase().includes(q),
    );

    // 2. Recalculate pages
    this.totalPages = Math.max(
      1,
      Math.ceil(this.filteredProvidersList.length / this.pageSize),
    );
    this.page = Math.min(this.page, this.totalPages);

    // 3. Slice the current page
    const start = (this.page - 1) * this.pageSize;
    this.pagedProviders = this.filteredProvidersList.slice(
      start,
      start + this.pageSize,
    );

    this.rangeStart = this.filteredProvidersList.length ? start + 1 : 0;
    this.rangeEnd = start + this.pagedProviders.length;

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
    this.newProvider = { name: '', phone: '' };
    this.submitted = false;
    this.toastMessage = null;
    this.fieldErrors = {};
    this.displayModal = true;
  }

  showEditModal(provider: Provider) {
    this.isEditing = true;
    this.editingId = provider.id!;
    this.newProvider = { ...provider };
    this.submitted = false;
    this.toastMessage = null;
    this.fieldErrors = {};
    this.displayModal = true;
  }

  // --- Validation ---
  get providerDuplicate(): boolean {
    const name = this.newProvider.name.trim().toLowerCase();
    return (
      !!name &&
      this.providers.some(
        (p) => p.name.trim().toLowerCase() === name && p.id !== this.editingId,
      )
    );
  }

  get errors() {
    return {
      name: !this.newProvider.name.trim() || this.providerDuplicate,
    };
  }

  get hasErrors(): boolean {
    return this.errors.name;
  }

  fieldError(name: string): string | null {
    if (this.fieldErrors[name]) return this.fieldErrors[name];
    if (this.submitted && name === 'name') {
      if (!this.newProvider.name.trim())
        return 'Le nom du fournisseur est obligatoire.';
      if (this.providerDuplicate) return 'Un fournisseur porte déjà ce nom.';
    }
    return null;
  }

  saveProvider() {
    this.submitted = true;
    this.toastMessage = null;
    this.fieldErrors = {};

    if (this.hasErrors || this.saving) return;
    this.saving = true;

    const req =
      this.isEditing && this.editingId
        ? this.providerService.updateProvider(this.editingId, this.newProvider)
        : this.providerService.createProvider(this.newProvider);

    req.subscribe({
      next: () => {
        this.saving = false;
        this.displayModal = false;
        this.loadProviders();
        this.messageService.add({
          severity: 'success',
          summary: 'Succès',
          detail: this.isEditing ? 'Fournisseur modifié.' : 'Fournisseur créé.',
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

  confirmDelete(provider: Provider) {
    this.confirmationService.confirm({
      message: `Supprimer le fournisseur « ${provider.name} » ?`,
      header: 'Supprimer',
      icon: 'pi pi-exclamation-triangle',
      acceptLabel: 'Supprimer',
      rejectLabel: 'Annuler',
      accept: () => {
        this.providerService.deleteProvider(provider.id!).subscribe({
          next: () => {
            this.providers = this.providers.filter((p) => p.id !== provider.id);
            this.refreshPagination();
            this.messageService.add({
              severity: 'success',
              summary: 'Succès',
              detail: 'Fournisseur supprimé.',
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
