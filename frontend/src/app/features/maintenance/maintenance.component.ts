import { Component, OnInit, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { ConfirmDialogModule } from 'primeng/confirmdialog';
import { ToastModule } from 'primeng/toast';
import { ConfirmationService, MessageService } from 'primeng/api';
import { Category, Unit } from '../../core/services/product.service';
import { ApiError } from '../../core/utils/api-error';
import { PaginatedList } from '../../shared/pagination/paginated-list';
import { Notifier } from '../../shared/notifications/notifier.service';
import { CategoryFormComponent } from './components/category-form/category-form.component';
import { UnitFormComponent } from './components/unit-form/unit-form.component';
import {
  EMPTY_CATEGORY_FORM,
  CategoryFormValues,
} from './components/category-form/category-form.rules';
import {
  EMPTY_UNIT_FORM,
  UnitFormValues,
} from './components/unit-form/unit-form.rules';
import { MaintenanceFacade } from './maintenance.facade';
import { matchesText } from './maintenance.mappers';

type Tab = 'categories' | 'units';

@Component({
  selector: 'app-maintenance',
  standalone: true,
  imports: [
    CommonModule,
    FormsModule,
    ConfirmDialogModule,
    ToastModule,
    CategoryFormComponent,
    UnitFormComponent,
  ],
  providers: [ConfirmationService, MessageService, Notifier, MaintenanceFacade],
  templateUrl: './maintenance.component.html',
  styleUrl: './maintenance.component.css',
})
export class MaintenanceComponent implements OnInit {
  protected readonly facade = inject(MaintenanceFacade);
  private readonly messages = inject(MessageService);
  private readonly confirmation = inject(ConfirmationService);

  protected activeTab: Tab = 'categories';
  protected readonly search = signal('');

  protected readonly categoryPager = new PaginatedList(this.facade.categories, {
    pageSize: 50,
    filter: () => {
      const s = this.search();
      return (c) => matchesText(s, c.name);
    },
  });

  protected readonly unitPager = new PaginatedList(this.facade.units, {
    pageSize: 50,
    filter: () => {
      const s = this.search();
      return (u) => matchesText(s, u.name);
    },
  });

  // Category form state
  protected catModal = false;
  protected catIsEditing = false;
  protected catEditingId: number | null = null;
  protected catInitial: CategoryFormValues = { ...EMPTY_CATEGORY_FORM };
  protected catApiError: ApiError | null = null;

  // Unit form state
  protected unitModal = false;
  protected unitIsEditing = false;
  protected unitEditingId: number | null = null;
  protected unitInitial: UnitFormValues = { ...EMPTY_UNIT_FORM };
  protected unitApiError: ApiError | null = null;

  ngOnInit(): void {
    this.facade.load().subscribe({
      error: () =>
        this.messages.add({
          severity: 'error',
          summary: 'Erreur',
          detail: 'Impossible de charger les données.',
        }),
    });
  }

  protected setTab(tab: Tab): void {
    if (tab === this.activeTab) return;
    this.activeTab = tab;
    this.search.set('');
    this.categoryPager.first();
    this.unitPager.first();
  }

  protected onSearch(value: string): void {
    this.search.set(value);
    this.categoryPager.first();
    this.unitPager.first();
  }

  // --- Categories ---
  protected showAddCategory(): void {
    this.catIsEditing = false;
    this.catEditingId = null;
    this.catInitial = { ...EMPTY_CATEGORY_FORM };
    this.catApiError = null;
    this.catModal = true;
  }

  protected showEditCategory(cat: Category): void {
    this.catIsEditing = true;
    this.catEditingId = cat.id;
    this.catInitial = { name: cat.name };
    this.catApiError = null;
    this.catModal = true;
  }

  protected onSaveCategory(values: CategoryFormValues): void {
    this.catApiError = null;
    const payload = { name: values.name.trim() };
    const req =
      this.catIsEditing && this.catEditingId !== null
        ? this.facade.updateCategory(this.catEditingId, payload)
        : this.facade.createCategory(payload);

    req.subscribe({
      next: () => {
        this.catModal = false;
        this.categoryPager.first();
        this.messages.add({
          severity: 'success',
          summary: 'Succès',
          detail: this.catIsEditing
            ? 'Catégorie modifiée.'
            : 'Catégorie créée.',
        });
      },
      error: (err: ApiError) => {
        this.catApiError = err;
        this.messages.add({
          severity: 'error',
          summary: 'Erreur',
          detail: err.message,
        });
      },
    });
  }

  protected confirmDeleteCategory(cat: Category): void {
    this.confirmation.confirm({
      message: `Supprimer la catégorie « ${cat.name} » ?`,
      header: 'Supprimer',
      icon: 'pi pi-exclamation-triangle',
      acceptLabel: 'Supprimer',
      rejectLabel: 'Annuler',
      accept: () =>
        this.facade.deleteCategory(cat.id).subscribe({
          next: () =>
            this.messages.add({
              severity: 'success',
              summary: 'Succès',
              detail: 'Catégorie supprimée.',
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

  // --- Units ---
  protected showAddUnit(): void {
    this.unitIsEditing = false;
    this.unitEditingId = null;
    this.unitInitial = { ...EMPTY_UNIT_FORM };
    this.unitApiError = null;
    this.unitModal = true;
  }

  protected showEditUnit(unit: Unit): void {
    this.unitIsEditing = true;
    this.unitEditingId = unit.id;
    this.unitInitial = { name: unit.name };
    this.unitApiError = null;
    this.unitModal = true;
  }

  protected onSaveUnit(values: UnitFormValues): void {
    this.unitApiError = null;
    const payload = { name: values.name.trim() };
    const req =
      this.unitIsEditing && this.unitEditingId !== null
        ? this.facade.updateUnit(this.unitEditingId, payload)
        : this.facade.createUnit(payload);

    req.subscribe({
      next: () => {
        this.unitModal = false;
        this.unitPager.first();
        this.messages.add({
          severity: 'success',
          summary: 'Succès',
          detail: this.unitIsEditing ? 'Unité modifiée.' : 'Unité créée.',
        });
      },
      error: (err: ApiError) => {
        this.unitApiError = err;
        this.messages.add({
          severity: 'error',
          summary: 'Erreur',
          detail: err.message,
        });
      },
    });
  }

  protected confirmDeleteUnit(unit: Unit): void {
    this.confirmation.confirm({
      message: `Supprimer l'unité « ${unit.name} » ?`,
      header: 'Supprimer',
      icon: 'pi pi-exclamation-triangle',
      acceptLabel: 'Supprimer',
      rejectLabel: 'Annuler',
      accept: () =>
        this.facade.deleteUnit(unit.id).subscribe({
          next: () =>
            this.messages.add({
              severity: 'success',
              summary: 'Succès',
              detail: 'Unité supprimée.',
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
