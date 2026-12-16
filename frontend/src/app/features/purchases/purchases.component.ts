import { Component, OnInit, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { DropdownModule } from 'primeng/dropdown';
import { ConfirmDialogModule } from 'primeng/confirmdialog';
import { ToastModule } from 'primeng/toast';
import { ConfirmationService, MessageService } from 'primeng/api';
import {
  PurchaseResponse,
  PurchaseRequest,
} from '../../core/services/purchase.service';
import { ApiError } from '../../core/utils/api-error';
import { PaginatedList } from '../../shared/pagination/paginated-list';
import { PurchaseFormComponent } from './components/purchase-form/purchase-form.component';
import { PurchaseFormValues } from './components/purchase-form/purchase-form.rules';
import { PurchasesFacade } from './purchases.facade';
import { matchesPurchase } from './purchases.mappers';

@Component({
  selector: 'app-purchases',
  standalone: true,
  imports: [
    CommonModule,
    FormsModule,
    DropdownModule,
    ConfirmDialogModule,
    ToastModule,
    PurchaseFormComponent,
  ],
  providers: [ConfirmationService, MessageService, PurchasesFacade],
  templateUrl: './purchases.component.html',
  styleUrl: './purchases.component.css',
})
export class PurchasesComponent implements OnInit {
  protected readonly facade = inject(PurchasesFacade);
  private readonly messages = inject(MessageService);
  private readonly confirmation = inject(ConfirmationService);

  protected readonly searchText = signal('');

  protected readonly pager = new PaginatedList(this.facade.purchases, {
    pageSize: 25,
    filter: () => {
      const search = this.searchText();
      return (p) => matchesPurchase(search, p);
    },
  });

  protected displayModal = false;
  protected formApiError: ApiError | null = null;

  ngOnInit(): void {
    this.facade.load().subscribe({
      next: () => this.pager.first(),
      error: () =>
        this.messages.add({
          severity: 'error',
          summary: 'Erreur',
          detail: 'Impossible de charger les achats.',
        }),
    });
  }

  protected onSearch(value: string): void {
    this.searchText.set(value);
    this.pager.first();
  }

  protected showModal(): void {
    this.formApiError = null;
    this.facade.prepareForm();
    this.displayModal = true;
  }

  protected onSave(values: PurchaseFormValues): void {
    this.formApiError = null;
    const payload: PurchaseRequest = {
      providerId: values.providerId!,
      items: values.items.map((i) => ({
        productId: i.productId,
        quantity: i.quantity,
        price: i.price,
      })),
    };

    this.facade.create(payload).subscribe({
      next: () => {
        this.displayModal = false;
        this.pager.first();
        this.messages.add({
          severity: 'success',
          summary: 'Succès',
          detail: 'Achat enregistré avec succès.',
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

  protected confirmDelete(purchase: PurchaseResponse): void {
    this.confirmation.confirm({
      message: `Voulez-vous supprimer l'achat #${purchase.id} ? Cette action est définitive.`,
      header: 'Confirmation',
      icon: 'pi pi-exclamation-triangle',
      acceptLabel: 'Supprimer',
      rejectLabel: 'Annuler',
      accept: () =>
        this.facade.delete(purchase.id).subscribe({
          next: () =>
            this.messages.add({
              severity: 'success',
              summary: 'Succès',
              detail: 'Achat supprimé.',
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
