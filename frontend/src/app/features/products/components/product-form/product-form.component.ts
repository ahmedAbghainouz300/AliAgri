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
import { DropdownModule } from 'primeng/dropdown';
import { InputTextModule } from 'primeng/inputtext';
import {
  Product,
  Category,
  Unit,
} from '../../../../core/services/product.service';
import { ApiError } from '../../../../core/utils/map-api-error';
import { FormFieldErrors } from '../../../../shared/forms/form-field-errors';
import {
  EMPTY_PRODUCT_FORM,
  ProductFormValues,
  productPreflight,
} from './product-form.rules';

@Component({
  selector: 'app-product-form',
  standalone: true,
  imports: [
    CommonModule,
    FormsModule,
    DialogModule,
    DropdownModule,
    InputTextModule,
  ],
  templateUrl: './product-form.component.html',
  styleUrl: './product-form.component.css',
})
export class ProductFormComponent implements OnChanges {
  @Input() visible = false;
  @Input() isEditing = false;
  @Input() initial: ProductFormValues = { ...EMPTY_PRODUCT_FORM };
  @Input() editingId: number | null = null;
  @Input() products: readonly Product[] = [];
  @Input() categories: Category[] = [];
  @Input() units: Unit[] = [];
  @Input() saving = false;
  @Input() apiError: ApiError | null = null;

  @Output() save = new EventEmitter<ProductFormValues>();
  @Output() cancel = new EventEmitter<void>();

  protected values: ProductFormValues = { ...EMPTY_PRODUCT_FORM };
  protected readonly errors: FormFieldErrors;

  constructor() {
    this.errors = new FormFieldErrors(
      productPreflight(
        () => this.values,
        () => this.editingId,
        () => this.products,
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
    if (!this.isValid()) return;
    this.save.emit(this.values);
  }

  protected onVisibleChange(visible: boolean): void {
    if (!visible) this.cancel.emit();
  }

  private isValid(): boolean {
    return (
      !this.errors.get('name') &&
      !this.errors.get('licenseNumber') &&
      !this.errors.get('categoryId') &&
      !this.errors.get('unitId') &&
      !this.errors.get('stockQuantity')
    );
  }
}
