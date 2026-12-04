import { Component, OnInit, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { ProviderRowComponent } from './components/provider-row/provider-row.component';
import { ButtonModule } from 'primeng/button';
import { DialogModule } from 'primeng/dialog';
import { InputTextModule } from 'primeng/inputtext';
import { ConfirmDialogModule } from 'primeng/confirmdialog';
import { ToastModule } from 'primeng/toast';
import { DropdownModule } from 'primeng/dropdown';
import { ConfirmationService, MessageService } from 'primeng/api';
import {
  ProviderService,
  Provider,
} from '../../core/services/provider.service';

@Component({
  selector: 'app-providers',
  standalone: true,
  imports: [
    CommonModule,
    FormsModule,
    ProviderRowComponent,
    ButtonModule,
    DialogModule,
    InputTextModule,
    ConfirmDialogModule,
    ToastModule,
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

  searchText: string = '';
  providers: Provider[] = [];
  loading = true;
  saving = false;

  displayModal: boolean = false;
  isEditing: boolean = false;
  newProvider: Provider = { name: '', phone: '' };
  editingId: number | null = null;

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
      error: (err) => {
        console.error('Error fetching providers:', err);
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

  get filteredProviders() {
    if (!this.searchText) return this.providers;
    const q = this.searchText.toLowerCase();
    return this.providers.filter(
      (p) =>
        p.name.toLowerCase().includes(q) || (p.phone && p.phone.includes(q)),
    );
  }

  private refreshPagination() {
    this.filteredProvidersList = this.filteredProviders;
    this.totalPages = Math.max(
      1,
      Math.ceil(this.filteredProvidersList.length / this.pageSize),
    );
    this.page = Math.min(this.page, this.totalPages);

    const start = (this.page - 1) * this.pageSize;
    this.pagedProviders = this.filteredProvidersList.slice(
      start,
      start + this.pageSize,
    );
    this.rangeStart = this.filteredProvidersList.length ? start + 1 : 0;
    this.rangeEnd = start + this.pagedProviders.length;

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
    this.displayModal = true;
  }

  showEditModal(provider: Provider) {
    this.isEditing = true;
    this.editingId = provider.id!;
    this.newProvider = { ...provider };
    this.displayModal = true;
  }

  saveProvider() {
    if (this.saving) return;
    this.saving = true;

    if (this.isEditing && this.editingId) {
      this.providerService
        .updateProvider(this.editingId, this.newProvider)
        .subscribe({
          next: (updated) => {
            this.saving = false;
            const index = this.providers.findIndex(
              (p) => p.id === this.editingId,
            );
            if (index !== -1) this.providers[index] = updated;
            this.displayModal = false;
            this.refreshPagination();
            this.messageService.add({
              severity: 'success',
              summary: 'Succès',
              detail: 'Fournisseur modifié.',
            });
          },
          error: () => {
            this.saving = false;
            this.messageService.add({
              severity: 'error',
              summary: 'Erreur',
              detail: 'La modification a échoué.',
            });
          },
        });
    } else {
      this.providerService.createProvider(this.newProvider).subscribe({
        next: (saved) => {
          this.saving = false;
          this.providers.push(saved);
          this.displayModal = false;
          this.page = 1;
          this.refreshPagination();
          this.messageService.add({
            severity: 'success',
            summary: 'Succès',
            detail: 'Fournisseur créé.',
          });
        },
        error: () => {
          this.saving = false;
          this.messageService.add({
            severity: 'error',
            summary: 'Erreur',
            detail: 'La création a échoué.',
          });
        },
      });
    }
  }

  confirmDelete(provider: Provider) {
    this.confirmationService.confirm({
      message: `Supprimer le fournisseur « ${provider.name} » ? Cette action est définitive.`,
      header: 'Supprimer le fournisseur',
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
          error: () => {
            this.messageService.add({
              severity: 'error',
              summary: 'Erreur',
              detail:
                'Suppression impossible : ce fournisseur est utilisé dans un achat.',
            });
          },
        });
      },
    });
  }
}
