import {
  FARA_CONSULTATII,
  FARA_VACCINARI,
  fisaPacientContent,
  TITLU_FISA,
} from './templates/fisa-pacient';
import { pdfAge, pdfCount, pdfDay } from './pdf-format';
import type { FisaPacientDto } from '@vetcare/shared';

function fisa(changes: Partial<FisaPacientDto> = {}): FisaPacientDto {
  return {
    animal: {
      id: 1,
      nume: 'Tigrișor',
      specieId: 2,
      specie: 'Pisică',
      rasa: null,
      sex: 'M',
      dataNasterii: '2023-09-15',
      culoare: 'tigrat',
      microcip: null,
      sterilizat: true,
      activ: true,
      observatii: null,
      proprietarId: 5,
      proprietar: { id: 5, nume: 'Marin', prenume: 'Ioana', telefon: '0722123456' },
      creatLa: '2026-11-11T08:00:00.000Z',
    },
    proprietar: {
      id: 5,
      nume: 'Marin',
      prenume: 'Ioana',
      telefon: '0722123456',
      email: null,
      adresa: 'Str. Lalelelor 3',
      observatii: null,
      activ: true,
      creatLa: '2026-11-11T08:00:00.000Z',
      nrAnimale: 1,
    },
    sumar: {
      nrConsultatii: 0,
      ultimaConsultatie: null,
      ultimaGreutateKg: null,
      urmatorulRapel: null,
      nrProgramariViitoare: 0,
    },
    consultatii: [],
    vaccinari: [],
    evolutieGreutate: [],
    programariViitoare: [],
    ...changes,
  };
}

describe('PDF: formatare și fișa pacientului (docs/RAPOARTE.md §8.1)', () => {
  it('zilele `date` se afișează fără conversie de fus orar', () => {
    expect(pdfDay('2026-01-01')).toBe('01.01.2026');
    expect(pdfDay('2026-12-31')).toBe('31.12.2026');
  });

  it('vârsta folosește aceleași forme ca în interfață', () => {
    expect(pdfAge('2023-09-15', '2026-11-11')).toBe('3 ani și 1 lună');
    expect(pdfAge('2025-11-11', '2026-11-11')).toBe('1 an');
    expect(pdfAge('2024-09-11', '2026-11-11')).toBe('2 ani și 2 luni');
    expect(pdfAge('2026-06-01', '2026-11-11')).toBe('5 luni');
    expect(pdfAge('2026-10-11', '2026-11-11')).toBe('1 lună');
    expect(pdfAge('2026-10-30', '2026-11-11')).toBe('12 zile');
    expect(pdfAge('2026-11-10', '2026-11-11')).toBe('1 zi');
    expect(pdfAge('2026-11-11', '2026-11-11')).toBe('0 zile');
    expect(pdfAge('2026-10-21', '2026-11-11')).toBe('21 de zile');
    expect(pdfAge('2006-11-11', '2026-11-11')).toBe('20 de ani');
  });

  it('numeralele respectă acordul, ca `formatCount` din interfață', () => {
    expect(pdfCount(1, 'zi', 'zile')).toBe('1 zi');
    expect(pdfCount(19, 'zi', 'zile')).toBe('19 zile');
    expect(pdfCount(20, 'zi', 'zile')).toBe('20 de zile');
    expect(pdfCount(101, 'zi', 'zile')).toBe('101 zile');
    expect(pdfCount(120, 'zi', 'zile')).toBe('120 de zile');
    expect(pdfCount(0, 'zi', 'zile')).toBe('0 zile');
  });

  it('conține titlul, datele pacientului și ale proprietarului, cu texte pentru liste goale', () => {
    const text = JSON.stringify(fisaPacientContent(fisa(), '2026-11-11'));
    expect(TITLU_FISA).toBe('FIȘA PACIENTULUI');
    for (const expected of [
      TITLU_FISA,
      'Tigrișor',
      'Pisică',
      'Mascul',
      '15.09.2023 (3 ani și 1 lună)',
      'Ioana Marin',
      '0722 123 456',
      'Str. Lalelelor 3',
      'Vaccinări',
      'Istoric consultații',
      FARA_VACCINARI,
      FARA_CONSULTATII,
    ])
      expect(text).toContain(expected);
  });

  it('afișează vaccinările în tabel și consultațiile fără câmpurile goale', () => {
    const text = JSON.stringify(
      fisaPacientContent(
        fisa({
          vaccinari: [
            {
              id: 1,
              vaccin: 'Purevax RCPCh',
              dataAdministrarii: '2026-11-11',
              dataRapel: '2027-11-11',
              serieLot: 'L-123',
              observatii: null,
              externa: false,
              stareRapel: 'valabil',
            },
          ],
          consultatii: [
            {
              id: 9,
              dataOra: '2026-11-11T08:00:00.000Z',
              medic: 'Popescu Ana',
              inchisa: true,
              greutateKg: 4.2,
              temperatura: null,
              anamneza: null,
              diagnostic: 'Otită externă',
              recomandari: 'Control peste 7 zile.',
              servicii: 'Consultație generală',
              prescriptii: [
                {
                  medicament: 'Meloxicam',
                  cantitate: 0.5,
                  unitate: 'ml',
                  doza: '0,1 ml/zi',
                  durataZile: 5,
                  instructiuni: null,
                  eliberat: true,
                },
                {
                  medicament: 'Amoxicilină',
                  cantitate: 21,
                  unitate: 'comprimate',
                  doza: '1 cp/zi',
                  durataZile: 21,
                  instructiuni: null,
                  eliberat: false,
                },
              ],
            },
          ],
        }),
        '2026-11-11',
      ),
    );
    for (const expected of [
      'Data administrării',
      'Purevax RCPCh',
      '11.11.2027',
      'L-123',
      '11.11.2026 10:00 — Dr. Popescu Ana',
      '4,2 kg',
      'Otită externă',
      'Meloxicam — 0,5 ml, 0,1 ml/zi, 5 zile, eliberat',
      'Amoxicilină — 21 comprimate, 1 cp/zi, 21 de zile, rețetă',
      'Control peste 7 zile.',
    ])
      expect(text).toContain(expected);
    expect(text).not.toContain('Temperatură');
    expect(text).not.toContain('Anamneză');
    expect(text).not.toContain(FARA_VACCINARI);
    expect(text).not.toContain(FARA_CONSULTATII);
  });
});
