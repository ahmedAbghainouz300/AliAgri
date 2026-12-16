import {
  Component,
  EventEmitter,
  Input,
  OnChanges,
  Output,
  SimpleChanges,
} from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { DialogModule } from 'primeng/dialog';
import { InputTextModule } from 'primeng/inputtext';
import { ApiError } from '../../../../core/utils/api-error';
import { FormFieldErrors } from '../../../../shared/forms/form-field-errors';
import {
  EMPTY_CATEGORY_FORM,
  CategoryFormValues,
  categoryPreflight,
} from './category-form.rules';

@Component({
  selector: 'app-category-form',
  standalone: true,
  imports: [CommonModule, FormsModule, DialogModule, InputTextModule],
  templateUrl: './category-form.component.html',
  styleUrl: './category-form.component.css',
})
export class CategoryFormComponent implements OnChanges {
  @Input() visible = false;
  @Input() isEditing = false;
  @Input() initial: CategoryFormValues = { ...EMPTY_CATEGORY_FORM };
  @Input() editingId: number | null = null;
  @Input() categories: readonly { id: number; name: string }[] = [];
  @Input() saving = false;
  @Input() apiError: ApiError | null = null;

  @Output() save = new EventEmitter<CategoryFormValues>();
  @Output() cancel = new EventEmitter<void>();

  protected values: CategoryFormValues = { ...EMPTY_CATEGORY_FORM };
  protected readonly errors: FormFieldErrors;

  constructor() {
    this.errors = new FormFieldErrors(
      categoryPreflight(
        () => this.values,
        () => this.editingId,
        () => this.categories,
      ),
    );
  }

  ngOnChanges(changes: SimpleChanges): void {
    if (changes['visible']?.currentValue === true) {
      this.values = { ...this.initial };
      this.errors.reset();
    }
    if (changes['apiError'] && this.apiError) {
      this.errors.setApiError(this.apiError);
    }
  }

  protected submit(): void {
    this.errors.markSubmitted();
    if (this.errors.get('name')) return;
    this.save.emit(this.values);
  }

  protected onVisibleChange(visible: boolean): void {
    if (!visible) this.cancel.emit();
  }
}
