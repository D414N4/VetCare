import type { ProprietarDto } from '@vetcare/shared';
import type { Proprietar } from './proprietar.entity';

export function toProprietarDto(owner: Proprietar, nrAnimale: number): ProprietarDto {
  return {
    id: owner.id,
    nume: owner.nume,
    prenume: owner.prenume,
    telefon: owner.telefon,
    email: owner.email,
    adresa: owner.adresa,
    observatii: owner.observatii,
    activ: owner.activ,
    creatLa: owner.creatLa.toISOString(),
    nrAnimale,
  };
}
