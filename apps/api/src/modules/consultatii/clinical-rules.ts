import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  NotFoundException,
} from '@nestjs/common';
import { Rol, type UtilizatorDto } from '@vetcare/shared';
import type { EntityManager } from 'typeorm';
import { validationError } from '../../common/validation';
import { Medicament } from '../medicamente/medicament.entity';
import { Consultatie } from './consultatie.entity';

export const INACTIVE_CATALOG = 'Serviciul sau medicamentul selectat este inactiv.';

export function assertAuthor(consultatie: Consultatie, user: UtilizatorDto): void {
  if (user.rol !== Rol.ADMIN && (user.rol !== Rol.MEDIC || user.medicId !== consultatie.medicId))
    throw new ForbiddenException('Puteți modifica doar consultațiile proprii.');
}

export async function lockConsultatie(
  manager: EntityManager,
  id: number,
  user: UtilizatorDto,
  allowClosed = false,
) {
  const consultatie = await manager.getRepository(Consultatie).findOne({
    where: { id },
    lock: { mode: 'pessimistic_write' },
  });
  if (!consultatie) throw new NotFoundException('Consultația nu a fost găsită.');
  assertAuthor(consultatie, user);
  if (consultatie.inchisa && !allowClosed) throw new ConflictException('Consultația este închisă.');
  return consultatie;
}

export function validateRapel(administered: string, booster?: string | null): void {
  if (booster && booster <= administered)
    throw new BadRequestException('Data rapelului trebuie să fie după data administrării.');
}

export async function lockMedicament(manager: EntityManager, id: number, adding = true) {
  const medicament = await manager.getRepository(Medicament).findOne({
    where: { id },
    lock: { mode: 'pessimistic_write' },
  });
  if (!medicament) throw new BadRequestException('Medicamentul selectat nu există.');
  if (adding && !medicament.activ) throw new BadRequestException(INACTIVE_CATALOG);
  return medicament;
}

export function assertVaccin(medicament: Medicament): void {
  if (!medicament.esteVaccin)
    throw new BadRequestException('Medicamentul selectat nu este vaccin.');
}

export async function decreaseStock(
  manager: EntityManager,
  medicament: Medicament,
  quantity: number,
) {
  // PostgreSQL UPDATE via EntityManager.query returns [rows, affectedCount], not just rows.
  const result: [{ stoc_curent: string }[], number] = await manager.query(
    `UPDATE medicamente SET stoc_curent = stoc_curent - $1::numeric
     WHERE id = $2 AND stoc_curent >= $1::numeric RETURNING stoc_curent`,
    [quantity, medicament.id],
  );
  if (result[1] !== 1)
    throw new ConflictException(
      `Stoc insuficient pentru ${medicament.denumire}: disponibil ${formatQuantity(medicament.stocCurent)} ${medicament.unitateMasura}.`,
    );
}

const quantityFormat = new Intl.NumberFormat('ro-RO', { maximumFractionDigits: 2 });

export function formatQuantity(value: number): string {
  return quantityFormat.format(value);
}

export async function restoreStock(manager: EntityManager, medicamentId: number, quantity: number) {
  await lockMedicament(manager, medicamentId, false);
  const result: [{ stoc_curent: string }[], number] = await manager.query(
    `UPDATE medicamente SET stoc_curent = stoc_curent + $1::numeric
     WHERE id = $2 AND stoc_curent + $1::numeric <= 99999999.99 RETURNING stoc_curent`,
    [quantity, medicamentId],
  );
  if (result[1] !== 1)
    throw validationError({ cantitate: 'Stocul rezultat nu poate depăși 99999999,99.' });
}
