import { useSearchParams } from 'react-router';
import type { Rol } from '@vetcare/shared';
import { readClinicalParams } from './common';

export function useClinicalLocation(vaccination = false, role?: Rol, medicId?: number | null) {
  const [search, setSearch] = useSearchParams(
    !vaccination && role === 'medic' && medicId ? { medicId: String(medicId) } : {},
  );
  const params = readClinicalParams(search, vaccination);
  const update = (values: Record<string, string>, resetPage = true) =>
    setSearch((previous) => {
      const next = new URLSearchParams(previous);
      for (const [key, value] of Object.entries(values)) {
        if (value || key === 'de' || key === 'pana') next.set(key, value);
        else next.delete(key);
      }
      if (resetPage) next.set('page', '1');
      return next;
    });
  const onSort = (sort: string) =>
    update({
      sort,
      order: params.sort === sort && params.order === 'desc' ? 'asc' : 'desc',
    });
  return { params, update, onSort };
}
