import type { ProgramareDto } from '@vetcare/shared';
import type { Programare } from './programare.entity';

export type ProgramareWithConsultatie = Programare & { consultatie?: { id: number } | null };

export function toProgramareDto(value: ProgramareWithConsultatie): ProgramareDto {
  const { animal, medic, creatDe } = value;
  const owner = animal.proprietar;
  return {
    id: value.id,
    animalId: value.animalId,
    animal: { id: animal.id, nume: animal.nume, specie: animal.specie.denumire },
    proprietar: { id: owner.id, nume: owner.nume, prenume: owner.prenume, telefon: owner.telefon },
    medicId: value.medicId,
    medic: { id: medic.id, nume: medic.nume, prenume: medic.prenume },
    dataOra: value.dataOra.toISOString(),
    dataOraSfarsit: value.dataOraSfarsit.toISOString(),
    durataMin: (value.dataOraSfarsit.getTime() - value.dataOra.getTime()) / 60_000,
    motiv: value.motiv,
    status: value.status,
    consultatieId: value.consultatie?.id ?? null,
    creatDe: creatDe ? { id: creatDe.id, numeComplet: creatDe.numeComplet } : null,
    creatLa: value.creatLa.toISOString(),
  };
}
