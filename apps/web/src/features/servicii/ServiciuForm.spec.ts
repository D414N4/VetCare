import { describe, expect, it } from 'vitest';
import { MESAJ_PRET } from '@vetcare/shared';
import { serviciuValidators, toServiciuBody } from './ServiciuForm';
import { readServiciiParams } from './ServiciiPage';

describe('Formular serviciu', () => {
  it('validează denumirea, categoria, prețul și durata în multipli de 15 minute', () => {
    expect(serviciuValidators.denumire('ab')).not.toBeNull();
    expect(serviciuValidators.categorie('invalid')).not.toBeNull();
    expect(serviciuValidators.pret('0,001')).toBe(MESAJ_PRET);
    expect(serviciuValidators.pret(0)).toBeNull();
    for (const duration of [0, 14, 16, 481, '', 30.5])
      expect(serviciuValidators.durataMin(duration)).not.toBeNull();
    for (const duration of [15, 30, 480]) expect(serviciuValidators.durataMin(duration)).toBeNull();
  });
  it('trimite numere JSON, nu șiruri formatate în lei', () => {
    expect(
      toServiciuBody({
        denumire: ' Consultație ',
        categorie: 'consultatie',
        pret: '125,50',
        durataMin: '30',
      }),
    ).toEqual({ denumire: 'Consultație', categorie: 'consultatie', pret: 125.5, durataMin: 30 });
  });
  it('restabilește filtrul categorie și ignoră categoriile necunoscute', () => {
    expect(
      readServiciiParams(new URLSearchParams('categorie=analize&sort=pret&activ=false')).categorie,
    ).toBe('analize');
    expect(readServiciiParams(new URLSearchParams('categorie=invalid')).categorie).toBeUndefined();
  });
});
