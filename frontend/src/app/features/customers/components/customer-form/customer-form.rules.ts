import { Customer } from '../../../../core/services/customer.service';

export interface CustomerFormValues {
  name: string;
  idCardNumber: string;
  address: string;
}

export const EMPTY_CUSTOMER_FORM: CustomerFormValues = {
  name: '',
  idCardNumber: '',
  address: '',
};

export function customerPreflight(
  get: () => CustomerFormValues,
  editingId: () => number | null,
  customers: () => readonly Customer[],
) {
  const isDuplicateName = () => {
    const name = get().name.trim().toLowerCase();
    if (!name) return false;
    const edit = editingId();
    return customers().some(
      (c) => c.name.trim().toLowerCase() === name && c.id !== edit,
    );
  };

  return {
    name: () => {
      if (!get().name.trim()) return 'Le nom du client est obligatoire.';
      if (isDuplicateName()) return 'Un client porte déjà ce nom.';
      return null;
    },
  };
}
