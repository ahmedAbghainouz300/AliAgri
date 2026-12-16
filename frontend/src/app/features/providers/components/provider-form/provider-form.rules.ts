import { Provider } from '../../../../core/services/provider.service';

export interface ProviderFormValues {
  name: string;
  phone: string;
}

export const EMPTY_PROVIDER_FORM: ProviderFormValues = {
  name: '',
  phone: '',
};

export function providerPreflight(
  get: () => ProviderFormValues,
  editingId: () => number | null,
  providers: () => readonly Provider[],
) {
  const isDuplicateName = () => {
    const name = get().name.trim().toLowerCase();
    if (!name) return false;
    const edit = editingId();
    return providers().some(
      (p) => p.name.trim().toLowerCase() === name && p.id !== edit,
    );
  };

  return {
    name: () => {
      if (!get().name.trim()) return 'Le nom du fournisseur est obligatoire.';
      if (isDuplicateName()) return 'Un fournisseur porte déjà ce nom.';
      return null;
    },
  };
}
