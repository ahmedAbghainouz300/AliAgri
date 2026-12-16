import { Product } from '../../../../core/services/product.service';

export interface ProductFormValues {
  name: string;
  licenseNumber: string;
  unitId: number | null;
  categoryId: number | null;
  stockQuantity: number | null;
}

export const EMPTY_PRODUCT_FORM: ProductFormValues = {
  name: '',
  licenseNumber: '',
  unitId: null,
  categoryId: null,
  stockQuantity: 0,
};

export function productPreflight(
  get: () => ProductFormValues,
  editingId: () => number | null,
  products: () => readonly Product[],
) {
  const isDuplicateLicense = () => {
    const lic = get().licenseNumber.trim().toLowerCase();
    if (!lic) return false;
    const edit = editingId();
    return products().some(
      (p) =>
        (p.licenseNumber ?? '').trim().toLowerCase() === lic && p.id !== edit,
    );
  };

  return {
    name: () =>
      get().name.trim() ? null : 'Le nom du produit est obligatoire.',
    licenseNumber: () => {
      if (!get().licenseNumber.trim())
        return 'Le numéro de licence est obligatoire.';
      if (isDuplicateLicense()) return 'Ce numéro de licence est déjà utilisé.';
      return null;
    },
    categoryId: () =>
      get().categoryId === null || get().categoryId === undefined
        ? 'Choisissez une catégorie.'
        : null,
    unitId: () =>
      get().unitId === null || get().unitId === undefined
        ? 'Choisissez une unité.'
        : null,
    stockQuantity: () => {
      const val = get().stockQuantity;
      if (val === null || val === undefined || val < 0) {
        return 'Saisissez une quantité positive ou nulle.';
      }
      return null;
    },
  };
}
