export interface UnitFormValues {
  name: string;
}

export const EMPTY_UNIT_FORM: UnitFormValues = { name: '' };

export function unitPreflight(
  get: () => UnitFormValues,
  editingId: () => number | null,
  units: () => readonly { id: number; name: string }[],
) {
  const isDuplicate = () => {
    const name = get().name.trim().toLowerCase();
    if (!name) return false;
    const edit = editingId();
    return units().some(
      (u) => u.name.trim().toLowerCase() === name && u.id !== edit,
    );
  };

  return {
    name: () => {
      if (!get().name.trim()) return 'Le nom est obligatoire.';
      if (isDuplicate()) return 'Une unité porte déjà ce nom.';
      return null;
    },
  };
}
