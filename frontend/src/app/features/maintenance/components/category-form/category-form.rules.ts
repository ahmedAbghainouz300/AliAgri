export interface CategoryFormValues {
  name: string;
}

export const EMPTY_CATEGORY_FORM: CategoryFormValues = { name: '' };

export function categoryPreflight(
  get: () => CategoryFormValues,
  editingId: () => number | null,
  categories: () => readonly { id: number; name: string }[],
) {
  const isDuplicate = () => {
    const name = get().name.trim().toLowerCase();
    if (!name) return false;
    const edit = editingId();
    return categories().some(
      (c) => c.name.trim().toLowerCase() === name && c.id !== edit,
    );
  };

  return {
    name: () => {
      if (!get().name.trim()) return 'Le nom est obligatoire.';
      if (isDuplicate()) return 'Une catégorie porte déjà ce nom.';
      return null;
    },
  };
}
