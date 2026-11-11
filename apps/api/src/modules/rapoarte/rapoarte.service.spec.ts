import { Rol, type UtilizatorDto } from '@vetcare/shared';
import type { DataSource } from 'typeorm';
import type { ConsultatiiService } from '../consultatii/consultatii.service';
import type { ProgramariService } from '../programari/programari.service';
import {
  QueryOcupareDto,
  QueryPerioadaRaportDto,
  QueryRapeluriDto,
  QueryStocRaportDto,
} from './dto/query-rapoarte.dto';
import { firstDayFiveMonthsBefore } from './perioada';
import {
  RapoarteService,
  rapeluriSumar,
  stocSumar,
  sumMoney,
  variationPct,
} from './rapoarte.service';
import {
  INCASARI_PE_CATEGORII_SQL,
  INCASARI_PE_LUNI_SQL,
  INCASARI_PE_MEDICI_SQL,
  INCASARI_PE_METODE_SQL,
  INCASARI_SUMAR_SQL,
} from './sql/incasari.sql';
import {
  OCUPARE_MEDICI_SQL,
  OCUPARE_PE_SAPTAMANI_SQL,
  OCUPARE_PE_ZILE_SQL,
} from './sql/ocupare.sql';
import { RAPELURI_SQL } from './sql/rapeluri.sql';
import { SPECII_SQL, SPECII_TOP_SERVICII_SQL } from './sql/specii.sql';
import { STOC_SQL } from './sql/stoc.sql';

const indicatori = {
  programari_azi: 3,
  programari_ramase_azi: 1,
  consultatii_deschise: 2,
  rapeluri_7_zile: 4,
  medicamente_critice: 1,
  facturi_neplatite: 2,
  total_neplatit: '150.50',
  incasari_luna: '1000.00',
  incasari_luna_anterioara: '900.00',
  consultatii_de_facturat: 5,
};

function setup() {
  const query = jest.fn((sql: string, params: unknown[]) =>
    Promise.resolve(
      sql.includes('generate_series')
        ? [{ luna: '2026-06', total: '10.00' }]
        : [{ ...indicatori, params }],
    ),
  );
  const calendar = jest.fn().mockResolvedValue([{ id: 1 }]);
  const findAll = jest.fn().mockResolvedValue({ items: [{ id: 9 }] });
  const service = new RapoarteService(
    { query } as unknown as DataSource,
    { calendar } as unknown as ProgramariService,
    { findAll } as unknown as ConsultatiiService,
  );
  return { service, query, calendar, findAll };
}

const user = (rol: Rol, medicId: number | null = null): UtilizatorDto => ({
  id: 1,
  email: 'x@vetcare.ro',
  numeComplet: 'Test',
  rol,
  medicId,
  medic: null,
  activ: true,
  creatLa: '2026-01-01T00:00:00.000Z',
});

describe('RapoarteService.tabloDeBord', () => {
  it('admin primește încasările și toate consultațiile deschise', async () => {
    const { service, query, findAll } = setup();
    const result = await service.tabloDeBord(user(Rol.ADMIN));
    expect(query.mock.calls[0][1]).toEqual([null]);
    expect(findAll.mock.calls[0][0]).toEqual(
      expect.objectContaining({ inchisa: 'false', pageSize: 10, medicId: undefined }),
    );
    expect(result.indicatori).toEqual(
      expect.objectContaining({
        totalNeplatit: 150.5,
        incasariLunaCurenta: 1000,
        incasariLunaAnterioara: 900,
      }),
    );
    expect(result.incasariUltimele6Luni).toEqual([{ luna: '2026-06', total: 10 }]);
    expect(result.consultatiiDeschise).toEqual([{ id: 9 }]);
  });

  it('recepția nu vede încasări și nici consultații deschise', async () => {
    const { service, findAll } = setup();
    const result = await service.tabloDeBord(user(Rol.RECEPTIE));
    expect(findAll).not.toHaveBeenCalled();
    expect(result.consultatiiDeschise).toEqual([]);
    expect(result.incasariUltimele6Luni).toBeNull();
    expect(result.indicatori.incasariLunaCurenta).toBeNull();
    expect(result.programariAzi).toEqual([{ id: 1 }]);
  });

  it('medicul primește indicatori și liste filtrate pe medicul lui', async () => {
    const { service, query, findAll, calendar } = setup();
    const medic = user(Rol.MEDIC, 7);
    const result = await service.tabloDeBord(medic);
    expect(query.mock.calls[0][1]).toEqual([7]);
    expect(findAll.mock.calls[0][0]).toEqual(expect.objectContaining({ medicId: 7 }));
    expect(calendar.mock.calls[0][1]).toBe(medic);
    expect(result.incasariUltimele6Luni).toBeNull();
  });

  it('calculează începutul ferestrei de 6 luni', () => {
    expect(firstDayFiveMonthsBefore('2026-11-12')).toBe('2026-06-01');
    expect(firstDayFiveMonthsBefore('2026-03-31')).toBe('2025-10-01');
  });
});

function reportSetup(rows: Array<[string, unknown[]]>) {
  const results = new Map(rows);
  const rowsFor = (sql: string) => Promise.resolve(results.get(sql) ?? []);
  const query = jest.fn((...args: [sql: string, params?: unknown[]]) => rowsFor(args[0]));
  const transaction = jest.fn(
    (_level: string, work: (manager: { query: typeof query }) => Promise<unknown>) =>
      work({ query }),
  );
  const service = new RapoarteService(
    { query, transaction } as unknown as DataSource,
    {} as ProgramariService,
    {} as ConsultatiiService,
  );
  const paramsOf = (sql: string) =>
    query.mock.calls.filter(([called]) => called === sql).map(([, params]) => params);
  return { service, query, transaction, paramsOf, rowsFor };
}

const rapel = (vaccinareId: number, zileRamase: number, areProgramare: boolean) => ({
  vaccinare_id: vaccinareId,
  animal_id: 10 + vaccinareId,
  animal_nume: 'Rex',
  specie_id: 1,
  specie: 'Câine',
  proprietar_id: 3,
  proprietar: 'Marin Ioana',
  telefon: '0722123456',
  email: null,
  medicament_id: 4,
  vaccin: 'Nobivac DHPPi',
  data_administrarii: '2025-11-11',
  data_rapel: '2026-11-11',
  zile_ramase: zileRamase,
  are_programare: areProgramare,
});

describe('R2: rapeluri scadente', () => {
  it('trimite orizontul și filtrele și calculează sumarul din rânduri', async () => {
    const { service, paramsOf } = reportSetup([
      [
        RAPELURI_SQL,
        [rapel(1, -3, false), rapel(2, 0, true), rapel(3, 7, false), rapel(4, 8, false)],
      ],
    ]);
    const result = await service.rapeluri(
      Object.assign(new QueryRapeluriDto(), { zile: 14, specieId: 2 }),
    );
    expect(paramsOf(RAPELURI_SQL)).toEqual([[14, true, 2, null]]);
    expect(result.sumar).toEqual({
      total: 4,
      restante: 1,
      urmatoarele7Zile: 2,
      faraProgramare: 3,
    });
    expect(result.items[0]).toEqual(
      expect.objectContaining({
        vaccinareId: 1,
        animalId: 11,
        proprietar: 'Marin Ioana',
        zileRamase: -3,
        areProgramare: false,
        dataRapel: '2026-11-11',
      }),
    );
  });

  it('valorile implicite: 30 de zile, cu restanțe', async () => {
    const { service, paramsOf } = reportSetup([]);
    await service.rapeluri(new QueryRapeluriDto());
    expect(paramsOf(RAPELURI_SQL)).toEqual([[30, true, null, null]]);
    await service.rapeluri(Object.assign(new QueryRapeluriDto(), { includeRestante: 'false' }));
    expect(paramsOf(RAPELURI_SQL)[1]).toEqual([30, false, null, null]);
  });

  it('sumarul pe o listă goală are doar zerouri', () => {
    expect(rapeluriSumar([])).toEqual({
      total: 0,
      restante: 0,
      urmatoarele7Zile: 0,
      faraProgramare: 0,
    });
  });
});

describe('R3: încasări', () => {
  const sumar = (total: string, nr: number, medie: string) => ({
    total_incasat: total,
    nr_facturi: nr,
    valoare_medie: medie,
  });

  it('compară cu perioada anterioară și convertește sumele, în aceeași tranzacție', async () => {
    const { service, query, transaction, paramsOf, rowsFor } = reportSetup([
      [INCASARI_PE_LUNI_SQL, [{ luna: '2026-11', total: '1100.50', nr_facturi: 3 }]],
      [
        INCASARI_PE_MEDICI_SQL,
        [{ medic_id: 1, medic: 'Popescu Ana', nr_facturi: 3, total: '1100.50', procent: '100.0' }],
      ],
      [INCASARI_PE_CATEGORII_SQL, [{ categorie: 'medicamente', total: '100.50', procent: null }]],
      [INCASARI_PE_METODE_SQL, [{ metoda_plata: 'card', total: '1100.50', nr_facturi: 3 }]],
    ]);
    query.mockImplementation((sql: string, params?: unknown[]) =>
      sql === INCASARI_SUMAR_SQL
        ? Promise.resolve(
            params?.[0] === '2026-11-01'
              ? [sumar('1100.50', 3, '366.83')]
              : [sumar('1000.00', 2, '500.00')],
          )
        : rowsFor(sql),
    );
    const result = await service.incasari(
      Object.assign(new QueryPerioadaRaportDto(), { de: '2026-11-01', pana: '2026-11-30' }),
    );
    expect(transaction).toHaveBeenCalledWith('REPEATABLE READ', expect.any(Function));
    expect(paramsOf(INCASARI_SUMAR_SQL)).toEqual([
      ['2026-11-01', '2026-11-30'],
      ['2026-10-02', '2026-10-31'],
    ]);
    expect(result.perioada).toEqual({ de: '2026-11-01', pana: '2026-11-30' });
    expect(result.sumar).toEqual({
      totalIncasat: 1100.5,
      nrFacturi: 3,
      valoareMedie: 366.83,
      totalPerioadaAnterioara: 1000,
      variatiePct: 10.1,
    });
    expect(result.peLuni).toEqual([{ luna: '2026-11', total: 1100.5, nrFacturi: 3 }]);
    expect(result.peMedici).toEqual([
      { medicId: 1, medic: 'Popescu Ana', total: 1100.5, nrFacturi: 3, procent: 100 },
    ]);
    expect(result.peCategorii).toEqual([{ categorie: 'medicamente', total: 100.5, procent: 0 }]);
    expect(result.peMetode).toEqual([{ metodaPlata: 'card', total: 1100.5, nrFacturi: 3 }]);
  });

  it('variația este null când perioada anterioară nu are încasări', () => {
    expect(variationPct(500, 0)).toBeNull();
    expect(variationPct(0, 0)).toBeNull();
    expect(variationPct(0, 200)).toBe(-100);
    expect(variationPct(1000, 800)).toBe(25);
    expect(variationPct(800, 1000)).toBe(-20);
    expect(variationPct(100.25, 100)).toBe(0.3);
  });

  it('refuză perioadele inversate sau mai lungi de un an', async () => {
    const { service, transaction } = reportSetup([]);
    await expect(
      service.incasari(
        Object.assign(new QueryPerioadaRaportDto(), { de: '2026-05-02', pana: '2026-05-01' }),
      ),
    ).rejects.toThrow('Data de sfârșit trebuie să fie după data de început.');
    await expect(
      service.incasari(
        Object.assign(new QueryPerioadaRaportDto(), { de: '2025-01-01', pana: '2026-01-02' }),
      ),
    ).rejects.toThrow('Perioada maximă este de un an.');
    expect(transaction).not.toHaveBeenCalled();
  });
});

describe('R4: ocuparea medicilor', () => {
  it('trimite lista medicilor (sau null) și numără zilele lucrătoare', async () => {
    const { service, paramsOf } = reportSetup([
      [
        OCUPARE_MEDICI_SQL,
        [
          {
            medic_id: 1,
            medic: 'Popescu Ana',
            total: 10,
            efectuate: 6,
            programate: 2,
            anulate: 1,
            neprezentari: 1,
            minute_ocupate: 300,
            rata_anulare_pct: '10.0',
            rata_neprezentare_pct: '10.0',
            grad_ocupare_pct: '3.1',
          },
          {
            medic_id: 6,
            medic: 'Dumitrescu Elena',
            total: 0,
            efectuate: 0,
            programate: 0,
            anulate: 0,
            neprezentari: 0,
            minute_ocupate: 0,
            rata_anulare_pct: null,
            rata_neprezentare_pct: null,
            grad_ocupare_pct: '0.0',
          },
        ],
      ],
      [
        OCUPARE_PE_SAPTAMANI_SQL,
        [
          {
            saptamana: '2026-11-02',
            medic_id: 1,
            medic: 'Popescu Ana',
            total: 10,
            efectuate: 6,
            anulate: 1,
          },
        ],
      ],
      [OCUPARE_PE_ZILE_SQL, [{ zi_saptamana: 1, total: 10 }]],
    ]);
    const result = await service.ocupare(
      Object.assign(new QueryOcupareDto(), { de: '2026-11-01', pana: '2026-11-30' }),
    );
    expect(paramsOf(OCUPARE_MEDICI_SQL)).toEqual([['2026-11-01', '2026-11-30', null]]);
    expect(result.zileLucratoare).toBe(21);
    expect(result.medici[0]).toEqual({
      medicId: 1,
      medic: 'Popescu Ana',
      total: 10,
      efectuate: 6,
      programate: 2,
      anulate: 1,
      neprezentari: 1,
      minuteOcupate: 300,
      rataAnularePct: 10,
      rataNeprezentarePct: 10,
      gradOcuparePct: 3.1,
    });
    expect(result.medici[1]).toEqual(
      expect.objectContaining({ rataAnularePct: null, rataNeprezentarePct: null }),
    );
    expect(result.peSaptamani).toEqual([
      {
        saptamana: '2026-11-02',
        medicId: 1,
        medic: 'Popescu Ana',
        total: 10,
        efectuate: 6,
        anulate: 1,
      },
    ]);
    expect(result.peZileSaptamana).toEqual([{ ziSaptamana: 1, total: 10 }]);

    await service.ocupare(
      Object.assign(new QueryOcupareDto(), {
        de: '2026-11-01',
        pana: '2026-11-30',
        medicId: [1, 2],
      }),
    );
    expect(paramsOf(OCUPARE_PE_ZILE_SQL)[1]).toEqual(['2026-11-01', '2026-11-30', [1, 2]]);
  });
});

const stocRow = (
  id: number,
  stare: 'critic' | 'atentie' | 'ok',
  esteVaccin: boolean,
  valoareStoc: string,
  valoareConsum: string,
) => ({
  medicament_id: id,
  denumire: `Medicament ${id}`,
  forma: null,
  unitate_masura: 'buc',
  este_vaccin: esteVaccin,
  pret_unitar: '10.10',
  stoc_curent: '3.000',
  stoc_minim: '10.000',
  stare_stoc: stare,
  consum_perioada: '30.000',
  consum_mediu_zi: '1.00',
  zile_acoperire: id === 3 ? null : 3,
  valoare_stoc: valoareStoc,
  valoare_consum: valoareConsum,
  necesar_comanda: stare === 'ok' ? '0' : '17',
});

describe('R5: stoc și consum', () => {
  const rows = [
    stocRow(1, 'critic', false, '0.10', '0.20'),
    stocRow(2, 'atentie', true, '0.20', '0.10'),
    stocRow(3, 'ok', true, '100.05', '0.00'),
  ];

  it('BR-52: sumarul numără stările din toate rândurile, chiar dacă lista e filtrată', async () => {
    const { service, paramsOf } = reportSetup([[STOC_SQL, rows]]);
    const result = await service.stoc(
      Object.assign(new QueryStocRaportDto(), {
        de: '2026-10-13',
        pana: '2026-11-11',
        stareStoc: 'atentie',
        esteVaccin: 'true',
      }),
    );
    expect(paramsOf(STOC_SQL)).toEqual([['2026-10-13', '2026-11-11', null, null]]);
    expect(result.sumar).toEqual({
      critic: 1,
      atentie: 1,
      ok: 1,
      valoareStoc: 100.35,
      valoareConsum: 0.3,
    });
    expect(result.items.map((item) => item.medicamentId)).toEqual([2]);
  });

  it('convertește valorile numerice și păstrează acoperirea nelimitată ca null', async () => {
    const { service } = reportSetup([[STOC_SQL, rows]]);
    const result = await service.stoc(
      Object.assign(new QueryStocRaportDto(), { esteVaccin: 'false' }),
    );
    expect(result.items).toEqual([
      expect.objectContaining({
        medicamentId: 1,
        pretUnitar: 10.1,
        stocCurent: 3,
        stocMinim: 10,
        consumPerioada: 30,
        consumMediuZi: 1,
        zileAcoperire: 3,
        necesarComanda: 17,
      }),
    ]);
    const all = await service.stoc(new QueryStocRaportDto());
    expect(all.items.map((item) => item.zileAcoperire)).toEqual([3, 3, null]);
    expect(all.items[2].necesarComanda).toBe(0);
  });

  it('adună valorile în bani, fără erori de virgulă mobilă', () => {
    expect(sumMoney([0.1, 0.2])).toBe(0.3);
    expect(stocSumar([])).toEqual({
      critic: 0,
      atentie: 0,
      ok: 0,
      valoareStoc: 0,
      valoareConsum: 0,
    });
  });
});

describe('R6: statistici pe specii', () => {
  it('totalul consultațiilor este suma pe specii, iar sumele devin numere', async () => {
    const { service, transaction } = reportSetup([
      [
        SPECII_SQL,
        [
          {
            specie_id: 1,
            specie: 'Câine',
            pacienti_activi: 20,
            consultatii: 12,
            pacienti_consultati: 8,
            venit: '1200.00',
            venit_mediu_consultatie: '100.00',
          },
          {
            specie_id: 7,
            specie: 'Reptilă',
            pacienti_activi: 1,
            consultatii: 0,
            pacienti_consultati: 0,
            venit: '0',
            venit_mediu_consultatie: null,
          },
        ],
      ],
      [
        SPECII_TOP_SERVICII_SQL,
        [{ specie_id: 1, specie: 'Câine', serviciu: 'Consultație generală', nr: 9 }],
      ],
    ]);
    const result = await service.specii(new QueryPerioadaRaportDto());
    expect(transaction).toHaveBeenCalledTimes(1);
    expect(result.totalConsultatii).toBe(12);
    expect(result.specii).toEqual([
      {
        specieId: 1,
        specie: 'Câine',
        pacientiActivi: 20,
        consultatii: 12,
        pacientiConsultati: 8,
        venit: 1200,
        venitMediuConsultatie: 100,
      },
      {
        specieId: 7,
        specie: 'Reptilă',
        pacientiActivi: 1,
        consultatii: 0,
        pacientiConsultati: 0,
        venit: 0,
        venitMediuConsultatie: null,
      },
    ]);
    expect(result.topServicii).toEqual([
      { specieId: 1, specie: 'Câine', serviciu: 'Consultație generală', nr: 9 },
    ]);
  });
});
