import type { ProprietarRef, Rol } from '@vetcare/shared';

export const canManagePatients = (role: Rol | undefined) => role === 'admin' || role === 'receptie';
export const ownerName = (owner: Pick<ProprietarRef, 'nume' | 'prenume'>) =>
  `${owner.nume} ${owner.prenume}`;
export const positiveId = (value: string | null | undefined) => {
  if (!value || !/^[1-9]\d*$/.test(value)) return null;
  const id = Number(value);
  return Number.isSafeInteger(id) ? id : null;
};
