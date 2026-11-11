import { NotFoundException } from '@nestjs/common';
import { Rol, type FisaPacientDto, type UtilizatorDto } from '@vetcare/shared';
import type { DataSource } from 'typeorm';
import type { PdfService } from '../pdf/pdf.service';
import type { ProgramariService } from '../programari/programari.service';
import { FisaPacientService, nextBooster } from './fisa-pacient.service';
import {
  FISA_CONSULTATII_SQL,
  FISA_GREUTATE_SQL,
  FISA_VACCINARI_SQL,
} from './sql/fisa-pacient.sql';

type Vaccinare = FisaPacientDto['vaccinari'][number];

const creatLa = new Date('2026-11-11T08:00:00.000Z');
const animal = {
  id: 7,
  nume: 'Tigrișor',
  specieId: 2,
  specie: { id: 2, denumire: 'Pisică' },
  rasa: null,
  sex: 'M',
  dataNasterii: '2023-09-15',
  culoare: null,
  microcip: null,
  sterilizat: false,
  activ: true,
  observatii: null,
  proprietarId: 5,
  proprietar: {
    id: 5,
    nume: 'Marin',
    prenume: 'Ioana',
    telefon: '0722123456',
    email: 'ioana@example.ro',
    adresa: null,
    observatii: null,
    activ: true,
    creatLa,
  },
  creatLa,
};

const consultatieRow = (id: number, dataOra: string) => ({
  id,
  data_ora: new Date(dataOra),
  medic: 'Popescu Ana',
  inchisa: true,
  diagnostic: 'Control',
  greutate_kg: '4.25',
  temperatura: null,
  anamneza: null,
  recomandari: null,
  servicii: 'Consultație generală',
  prescriptii: [
    {
      medicament: 'Meloxicam',
      cantitate: '0.500',
      unitate: 'ml',
      doza: '0,1 ml/zi',
      durataZile: 5,
      instructiuni: null,
      eliberat: true,
    },
  ],
});

const vaccinareRow = (id: number, dataRapel: string | null, stare: string) => ({
  id,
  vaccin: `Vaccin ${id}`,
  data_administrarii: '2025-11-11',
  data_rapel: dataRapel,
  serie_lot: null,
  observatii: null,
  externa: false,
  stare_rapel: stare,
});

function setup(found: typeof animal | null = animal) {
  const rows = new Map<string, unknown[]>([
    [
      FISA_CONSULTATII_SQL,
      [consultatieRow(2, '2026-11-10T08:00:00Z'), consultatieRow(1, '2026-05-10T08:00:00Z')],
    ],
    [
      FISA_VACCINARI_SQL,
      [
        vaccinareRow(1, '2026-12-20', 'curand'),
        vaccinareRow(2, '2026-11-01', 'efectuat'),
        vaccinareRow(3, '2026-11-20', 'curand'),
      ],
    ],
    [
      FISA_GREUTATE_SQL,
      [
        { data: '2026-05-10', greutate_kg: '4.10' },
        { data: '2026-11-10', greutate_kg: '4.25' },
      ],
    ],
  ]);
  const query = jest.fn((sql: string) => Promise.resolve(rows.get(sql) ?? []));
  const findOne = jest.fn().mockResolvedValue(found);
  const countBy = jest.fn().mockResolvedValue(2);
  const dataSource = {
    query,
    getRepository: () => ({ findOne, countBy }),
  } as unknown as DataSource;
  const upcomingForAnimal = jest.fn().mockResolvedValue([{ id: 40 }]);
  const definition = jest.fn((content: unknown) => ({ content }));
  const render = jest.fn().mockResolvedValue(Buffer.from('%PDF-'));
  const service = new FisaPacientService(
    dataSource,
    { upcomingForAnimal } as unknown as ProgramariService,
    { definition, render } as unknown as PdfService,
  );
  return { service, query, findOne, countBy, upcomingForAnimal, definition, render };
}

const user = (rol: Rol, medicId: number | null = null): UtilizatorDto => ({
  id: 1,
  email: 'x@vetcare.ro',
  numeComplet: 'Utilizator Test',
  rol,
  medicId,
  medic: null,
  activ: true,
  creatLa: '2026-01-01T00:00:00.000Z',
});

describe('R1: fișa pacientului', () => {
  it('întoarce animalul, proprietarul complet, sumarul și listele mapate', async () => {
    const { service, query, findOne, countBy } = setup();
    const result = await service.fisa(7, user(Rol.RECEPTIE));
    expect(findOne).toHaveBeenCalledWith({
      where: { id: 7 },
      relations: { specie: true, proprietar: true },
    });
    expect(countBy).toHaveBeenCalledWith({ proprietarId: 5 });
    for (const sql of [FISA_CONSULTATII_SQL, FISA_VACCINARI_SQL, FISA_GREUTATE_SQL])
      expect(query).toHaveBeenCalledWith(sql, [7]);
    expect(result.animal).toEqual(expect.objectContaining({ id: 7, specie: 'Pisică' }));
    expect(result.proprietar).toEqual(
      expect.objectContaining({ id: 5, email: 'ioana@example.ro', nrAnimale: 2 }),
    );
    expect(result.sumar).toEqual({
      nrConsultatii: 2,
      ultimaConsultatie: '2026-11-10T08:00:00.000Z',
      ultimaGreutateKg: 4.25,
      urmatorulRapel: { vaccin: 'Vaccin 3', dataRapel: '2026-11-20' },
      nrProgramariViitoare: 1,
    });
    expect(result.consultatii[0]).toEqual(
      expect.objectContaining({ greutateKg: 4.25, temperatura: null }),
    );
    expect(result.consultatii[0].prescriptii[0].cantitate).toBe(0.5);
    expect(result.vaccinari[0]).toEqual(
      expect.objectContaining({ dataRapel: '2026-12-20', stareRapel: 'curand', serieLot: null }),
    );
    expect(result.evolutieGreutate).toEqual([
      { data: '2026-05-10', greutateKg: 4.1 },
      { data: '2026-11-10', greutateKg: 4.25 },
    ]);
  });

  it('programările viitoare vin din ProgramariService, cu utilizatorul curent (medicul vede doar ale lui)', async () => {
    const { service, upcomingForAnimal } = setup();
    const medic = user(Rol.MEDIC, 3);
    await service.fisa(7, medic);
    expect(upcomingForAnimal).toHaveBeenCalledWith(7, medic);
  });

  it('animalul inexistent → 404 „Animalul nu a fost găsit.”', async () => {
    const { service, query } = setup(null);
    await expect(service.fisa(99, user(Rol.ADMIN))).rejects.toThrow(
      new NotFoundException('Animalul nu a fost găsit.'),
    );
    expect(query).not.toHaveBeenCalled();
  });

  it('fără consultații și greutăți, sumarul are valori nule', async () => {
    const { service, query } = setup();
    query.mockResolvedValue([]);
    const result = await service.fisa(7, user(Rol.ADMIN));
    expect(result.sumar).toEqual(
      expect.objectContaining({
        nrConsultatii: 0,
        ultimaConsultatie: null,
        ultimaGreutateKg: null,
        urmatorulRapel: null,
      }),
    );
  });

  it('PDF-ul se numește Fisa-<Nume>-<azi>.pdf și poartă numele utilizatorului', async () => {
    const { service, definition, render } = setup();
    const result = await service.pdfDocument(7, user(Rol.ADMIN));
    expect(result.filename).toMatch(/^Fisa-Tigrișor-\d{4}-\d{2}-\d{2}\.pdf$/);
    expect(result.content.toString()).toBe('%PDF-');
    expect(definition).toHaveBeenCalledWith(
      expect.any(Array),
      'Utilizator Test',
      'Fișa pacientului Tigrișor',
    );
    expect(render).toHaveBeenCalledTimes(1);
  });
});

describe('R1: următorul rapel', () => {
  const vaccinare = (id: number, dataRapel: string | null, stareRapel: Vaccinare['stareRapel']) =>
    ({ id, vaccin: `V${id}`, dataRapel, stareRapel }) as Vaccinare;

  it('alege cel mai apropiat rapel restant, curând sau valabil', () => {
    expect(
      nextBooster([
        vaccinare(1, '2027-05-01', 'valabil'),
        vaccinare(2, '2026-10-01', 'restant'),
        vaccinare(3, '2026-11-20', 'curand'),
      ]),
    ).toEqual({ vaccin: 'V2', dataRapel: '2026-10-01' });
  });

  it('la aceeași dată a rapelului alege vaccinarea cu id mai mic', () => {
    expect(
      nextBooster([vaccinare(9, '2027-08-05', 'valabil'), vaccinare(4, '2027-08-05', 'valabil')]),
    ).toEqual({ vaccin: 'V4', dataRapel: '2027-08-05' });
  });

  it('ignoră vaccinările efectuate și cele fără rapel', () => {
    expect(
      nextBooster([vaccinare(1, '2026-01-01', 'efectuat'), vaccinare(2, null, 'fara')]),
    ).toBeNull();
  });
});
