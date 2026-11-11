import type { VaccinareDto } from '@vetcare/shared';
import type { Vaccinare } from './vaccinare.entity';

export function toVaccinareDto(value: Vaccinare): VaccinareDto {
  return {
    id: value.id,
    animalId: value.animalId,
    animal: { id: value.animal.id, nume: value.animal.nume, specie: value.animal.specie.denumire },
    proprietar: {
      id: value.animal.proprietar.id,
      nume: value.animal.proprietar.nume,
      prenume: value.animal.proprietar.prenume,
      telefon: value.animal.proprietar.telefon,
    },
    medicamentId: value.medicamentId,
    vaccin: value.medicament.denumire,
    consultatieId: value.consultatieId,
    externa: value.consultatieId === null,
    dataAdministrarii: value.dataAdministrarii,
    dataRapel: value.dataRapel,
    serieLot: value.serieLot,
    observatii: value.observatii,
  };
}
