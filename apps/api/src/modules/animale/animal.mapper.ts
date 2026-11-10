import type { AnimalDto } from '@vetcare/shared';
import type { Animal } from './animal.entity';

export function toAnimalDto(animal: Animal): AnimalDto {
  return {
    id: animal.id,
    nume: animal.nume,
    specieId: animal.specieId,
    specie: animal.specie.denumire,
    rasa: animal.rasa,
    sex: animal.sex,
    dataNasterii: animal.dataNasterii,
    culoare: animal.culoare,
    microcip: animal.microcip,
    sterilizat: animal.sterilizat,
    activ: animal.activ,
    observatii: animal.observatii,
    proprietarId: animal.proprietarId,
    proprietar: {
      id: animal.proprietar.id,
      nume: animal.proprietar.nume,
      prenume: animal.proprietar.prenume,
      telefon: animal.proprietar.telefon,
    },
    creatLa: animal.creatLa.toISOString(),
  };
}
