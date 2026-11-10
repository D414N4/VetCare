import { useEffect } from 'react';
import { Text } from '@mantine/core';
import { useSearchParams } from 'react-router';
import type { Rol } from '@vetcare/shared';
import { confirmAction } from '../../components';

export const MAX_DECIMAL = 99_999_999.99;
export const decimalInputProps = {
  min: 0,
  max: MAX_DECIMAL,
  decimalScale: 2,
  decimalSeparator: ',',
  thousandSeparator: '.',
  allowNegative: false,
  fixedDecimalScale: true,
  valueIsNumericString: true,
} as const;
export function quantityInputProps(unitateMasura: string) {
  return {
    hideControls: true,
    rightSection: (
      <Text size="xs" c="dimmed" truncate title={unitateMasura}>
        {unitateMasura}
      </Text>
    ),
    rightSectionWidth: 80,
    'aria-description': `Unitate de măsură: ${unitateMasura}`,
  };
}
export function toDecimal(value: number | string): number {
  if (typeof value === 'number') return value;
  const normalized = value.trim().replace(',', '.');
  return /^-?\d+(?:\.\d+)?$/.test(normalized) ? Number(normalized) : NaN;
}
export function validDecimal(value: number | string, max = MAX_DECIMAL, min = 0) {
  const number = toDecimal(value);
  return (
    Number.isFinite(number) &&
    number >= min &&
    number <= max &&
    Math.round(number * 100) / 100 === number
  );
}
export function validateLength(value: string, min: number, max: number, message: string) {
  const length = value.trim().length;
  return length >= min && length <= max ? null : message;
}
export const optionalText = (value: string) => value.trim() || null;
export const catalogPermissions = (role: Rol | undefined) => ({
  manage: role === 'admin',
  stockEntry: role === 'admin' || role === 'receptie',
  stockAdjustment: role === 'admin',
});
export function closeCatalogForm(dirty: boolean, onClose: () => void) {
  if (!dirty) return onClose();
  confirmAction({
    title: 'Modificări nesalvate',
    message: 'Aveți modificări nesalvate. Închideți fără să salvați?',
    confirmLabel: 'Închide fără salvare',
    onConfirm: onClose,
  });
}
export function readCatalogParams<S extends string>(search: URLSearchParams, sorts: readonly S[]) {
  const positiveInt = (key: string, fallback: number) => {
    const number = Number(search.get(key));
    return Number.isSafeInteger(number) && number > 0 ? number : fallback;
  };
  const sort = sorts.find((field) => field === search.get('sort')) ?? sorts[0];
  const size = positiveInt('pageSize', 20);
  const rawActiv = search.get('activ');
  const activ: 'true' | 'false' | 'toate' =
    rawActiv === 'false' || rawActiv === 'toate' ? rawActiv : 'true';
  return {
    page: positiveInt('page', 1),
    pageSize: [10, 20, 50].includes(size) ? size : 20,
    sort,
    order: search.get('order') === 'desc' ? ('desc' as const) : ('asc' as const),
    search: search.get('search') ?? '',
    activ,
  };
}
export function useCatalogLocation<S extends string>(sorts: readonly S[]) {
  const [search, setSearch] = useSearchParams();
  const params = readCatalogParams(search, sorts);
  const update = (values: Record<string, string>, resetPage = true) =>
    setSearch((previous) => {
      const next = new URLSearchParams(previous);
      for (const [key, value] of Object.entries(values)) {
        if (value) next.set(key, value);
        else next.delete(key);
      }
      if (resetPage) next.set('page', '1');
      return next;
    });
  const onSort = (sort: string) =>
    update({
      sort,
      order: params.sort === sort && params.order === 'asc' ? 'desc' : 'asc',
    });
  return { search, params, update, onSort };
}
export function useCatalogLastPage(total: number | undefined, page: number, pageSize: number) {
  const [, setSearch] = useSearchParams();
  useEffect(() => {
    if (total === undefined) return;
    const lastPage = Math.max(1, Math.ceil(total / pageSize));
    if (page > lastPage) {
      setSearch(
        (previous) => {
          const next = new URLSearchParams(previous);
          next.set('page', String(lastPage));
          return next;
        },
        { replace: true },
      );
    }
  }, [total, page, pageSize, setSearch]);
}
