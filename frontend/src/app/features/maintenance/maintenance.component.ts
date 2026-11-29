import { Component, OnInit, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { forkJoin } from 'rxjs';
import { ButtonModule } from 'primeng/button';
import { DialogModule } from 'primeng/dialog';
import { InputTextModule } from 'primeng/inputtext';
import { ConfirmDialogModule } from 'primeng/confirmdialog';
import { ToastModule } from 'primeng/toast';
import { ConfirmationService, MessageService } from 'primeng/api';
import { CategoryService } from '../../core/services/category.service';
import { UnitService } from '../../core/services/unit.service';
import { Category, Unit } from '../../core/services/product.service';

type MaintenanceTab = 'categories' | 'units';

const CATEGORY_DESCRIPTIONS: Record<string, string> = {
  pesticide: 'Produits de protection des cultures',
  pesticides: 'Produits de protection des cultures',
  fertilizer: 'Engrais et amendements',
  fertilisant: 'Engrais et amendements',
  engrais: 'Engrais et amendements',
  tool: 'Outils agricoles et équipements',
  outil: 'Outils agricoles et équipements',
  outils: 'Outils agricoles et équipements',
  seeds: 'Semences et plants',
  semences: 'Semences et plants',
};

@Component({
  selector: 'app-maintenance',
  standalone: true,
  imports: [
    CommonModule,
    FormsModule,
    ButtonModule,
    DialogModule,
    InputTextModule,
    ConfirmDialogModule,
    ToastModule,
  ],
  providers: [ConfirmationService, MessageService],
  templateUrl: './maintenance.component.html',
  styleUrl: './maintenance.component.css',
})
export class MaintenanceComponent implements OnInit {
  private categoryService = inject(CategoryService);
  private unitService = inject(UnitService);
  private confirmationService = inject(ConfirmationService);
  private messageService = inject(MessageService);

  activeTab: MaintenanceTab = 'categories';
  search = '';

  loading = true;
  loadError = false;
  saving = false;

  // --- Categories ---
  categories: Category[] = [];
  displayCategoryModal = false;
  isEditingCategory = false;
  newCategory: Category = { id: 0, name: '' };
  editingCategoryId: number | null = null;

  // --- Units ---
  units: Unit[] = [];
  displayUnitModal = false;
  isEditingUnit = false;
  newUnit: Unit = { id: 0, name: '' };
  editingUnitId: number | null = null;

  ngOnInit() {
    this.loadData(true);
  }

  setTab(tab: MaintenanceTab) {
    if (tab === this.activeTab) return;
    this.activeTab = tab;
    this.search = '';
  }

  // --- Data ---
  loadData(showSkeleton = false) {
    if (showSkeleton) {
      this.loading = true;
      this.loadError = false;
    }

    forkJoin({
      categories: this.categoryService.getCategories(),
      units: this.unitService.getUnits(),
    }).subscribe({
      next: ({ categories, units }) => {
        this.categories = categories;
        this.units = units;
        this.loading = false;
        this.loadError = false;
      },
      error: () => {
        this.loading = false;
        this.loadError = true;
        this.messageService.add({
          severity: 'error',
          summary: 'Erreur',
          detail: 'Impossible de charger les données.',
        });
      },
    });
  }

  // --- View helpers ---
  get filteredCategories(): Category[] {
    const q = this.search.trim().toLowerCase();
    return q
      ? this.categories.filter((c) => c.name.toLowerCase().includes(q))
      : this.categories;
  }

  get filteredUnits(): Unit[] {
    const q = this.search.trim().toLowerCase();
    return q
      ? this.units.filter((u) => u.name.toLowerCase().includes(q))
      : this.units;
  }

  describe(cat: Category): string {
    return CATEGORY_DESCRIPTIONS[cat.name.trim().toLowerCase()] ?? '';
  }

  get categoryDuplicate(): boolean {
    const name = this.newCategory.name.trim().toLowerCase();
    return (
      !!name &&
      this.categories.some(
        (c) =>
          c.name.trim().toLowerCase() === name &&
          c.id !== this.editingCategoryId,
      )
    );
  }

  get unitDuplicate(): boolean {
    const name = this.newUnit.name.trim().toLowerCase();
    return (
      !!name &&
      this.units.some(
        (u) =>
          u.name.trim().toLowerCase() === name && u.id !== this.editingUnitId,
      )
    );
  }

  get canSaveCategory(): boolean {
    return (
      !!this.newCategory.name.trim() && !this.categoryDuplicate && !this.saving
    );
  }

  get canSaveUnit(): boolean {
    return !!this.newUnit.name.trim() && !this.unitDuplicate && !this.saving;
  }

  // --- Category CRUD ---
  showAddCategory() {
    this.isEditingCategory = false;
    this.editingCategoryId = null;
    this.newCategory = { id: 0, name: '' };
    this.displayCategoryModal = true;
  }

  showEditCategory(cat: Category) {
    this.isEditingCategory = true;
    this.editingCategoryId = cat.id;
    this.newCategory = { ...cat };
    this.displayCategoryModal = true;
  }

  saveCategory() {
    if (!this.canSaveCategory) return;
    const trimmedName = this.newCategory.name.trim();
    this.newCategory.name = trimmedName;
    this.saving = true;

    const editing = this.isEditingCategory && this.editingCategoryId !== null;
    const payload = { name: trimmedName };
    const request = editing
      ? this.categoryService.updateCategory(
          this.editingCategoryId as number,
          payload,
        )
      : this.categoryService.createCategory(payload);

    request.subscribe({
      next: () => {
        this.saving = false;
        this.displayCategoryModal = false;
        this.loadData();
        this.messageService.add({
          severity: 'success',
          summary: 'Succès',
          detail: editing ? 'Catégorie modifiée.' : 'Catégorie créée.',
        });
      },
      error: () => {
        this.saving = false;
        this.messageService.add({
          severity: 'error',
          summary: 'Erreur',
          detail: editing
            ? 'La modification a échoué.'
            : 'La création a échoué.',
        });
      },
    });
  }

  deleteCategory(cat: Category) {
    this.confirmationService.confirm({
      message: `Supprimer la catégorie « ${cat.name} » ? Cette action échouera si des produits l'utilisent.`,
      header: 'Supprimer la catégorie',
      icon: 'pi pi-exclamation-triangle',
      acceptLabel: 'Supprimer',
      rejectLabel: 'Annuler',
      accept: () => {
        this.categoryService.deleteCategory(cat.id).subscribe({
          next: () => {
            this.loadData();
            this.messageService.add({
              severity: 'success',
              summary: 'Succès',
              detail: 'Catégorie supprimée.',
            });
          },
          error: () => {
            this.messageService.add({
              severity: 'error',
              summary: 'Erreur',
              detail:
                'Suppression impossible : cette catégorie est utilisée par un produit.',
            });
          },
        });
      },
    });
  }

  // --- Unit CRUD ---
  showAddUnit() {
    this.isEditingUnit = false;
    this.editingUnitId = null;
    this.newUnit = { id: 0, name: '' };
    this.displayUnitModal = true;
  }

  showEditUnit(unit: Unit) {
    this.isEditingUnit = true;
    this.editingUnitId = unit.id;
    this.newUnit = { ...unit };
    this.displayUnitModal = true;
  }

  saveUnit() {
    if (!this.canSaveUnit) return;
    const trimmedName = this.newUnit.name.trim();
    this.newUnit.name = trimmedName;
    this.saving = true;

    const editing = this.isEditingUnit && this.editingUnitId !== null;
    const payload = { name: trimmedName };
    const request = editing
      ? this.unitService.updateUnit(this.editingUnitId as number, payload)
      : this.unitService.createUnit(payload);

    request.subscribe({
      next: () => {
        this.saving = false;
        this.displayUnitModal = false;
        this.loadData();
        this.messageService.add({
          severity: 'success',
          summary: 'Succès',
          detail: editing ? 'Unité modifiée.' : 'Unité créée.',
        });
      },
      error: () => {
        this.saving = false;
        this.messageService.add({
          severity: 'error',
          summary: 'Erreur',
          detail: editing
            ? 'La modification a échoué.'
            : 'La création a échoué.',
        });
      },
    });
  }

  deleteUnit(unit: Unit) {
    this.confirmationService.confirm({
      message: `Supprimer l'unité « ${unit.name} » ? Cette action échouera si des produits l'utilisent.`,
      header: "Supprimer l'unité",
      icon: 'pi pi-exclamation-triangle',
      acceptLabel: 'Supprimer',
      rejectLabel: 'Annuler',
      accept: () => {
        this.unitService.deleteUnit(unit.id).subscribe({
          next: () => {
            this.loadData();
            this.messageService.add({
              severity: 'success',
              summary: 'Succès',
              detail: 'Unité supprimée.',
            });
          },
          error: () => {
            this.messageService.add({
              severity: 'error',
              summary: 'Erreur',
              detail:
                'Suppression impossible : cette unité est utilisée par un produit.',
            });
          },
        });
      },
    });
  }
}
