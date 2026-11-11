import { Injectable } from '@nestjs/common';
import { InjectDataSource } from '@nestjs/typeorm';
import { DataSource, type EntityManager } from 'typeorm';
import {
  Rol,
  StareStoc,
  type CategorieServiciu,
  type IncasariDto,
  type MetodaPlata,
  type OcupareDto,
  type PerioadaRaportDto,
  type RapelDto,
  type RapeluriDto,
  type SpeciiRaportDto,
  type StocRaportDto,
  type TabloDeBordDto,
  type UtilizatorDto,
} from '@vetcare/shared';
import { toNumber } from '../../common/numeric';
import { todayInClinic } from '../../common/time';
import { QueryConsultatiiDto } from '../consultatii/dto/consultatii.dto';
import { ConsultatiiService } from '../consultatii/consultatii.service';
import { QueryCalendarDto } from '../programari/dto/query-programari.dto';
import { ProgramariService } from '../programari/programari.service';
import {
  QueryOcupareDto,
  QueryPerioadaRaportDto,
  QueryRapeluriDto,
  QueryStocRaportDto,
} from './dto/query-rapoarte.dto';
import {
  defaultIncasari,
  defaultOcupare,
  defaultSpecii,
  defaultStoc,
  firstDayFiveMonthsBefore,
  previousPeriod,
  resolvePeriod,
  workingDays,
} from './perioada';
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
import { INDICATORI_SQL } from './sql/tablou-de-bord.sql';

export const CONSULTATII_DESCHISE_LIMIT = 10;

type Numeric = string;

interface IndicatoriRow {
  programari_azi: number;
  programari_ramase_azi: number;
  consultatii_deschise: number;
  rapeluri_7_zile: number;
  medicamente_critice: number;
  facturi_neplatite: number;
  total_neplatit: Numeric;
  incasari_luna: Numeric;
  incasari_luna_anterioara: Numeric;
  consultatii_de_facturat: number;
}

interface RapelRow {
  vaccinare_id: number;
  animal_id: number;
  animal_nume: string;
  specie_id: number;
  specie: string;
  proprietar_id: number;
  proprietar: string;
  telefon: string;
  email: string | null;
  medicament_id: number;
  vaccin: string;
  data_administrarii: string;
  data_rapel: string;
  zile_ramase: number;
  are_programare: boolean;
}

interface IncasariSumarRow {
  total_incasat: Numeric;
  nr_facturi: number;
  valoare_medie: Numeric;
}

interface IncasariLunaRow {
  luna: string;
  total: Numeric;
  nr_facturi: number;
}

interface IncasariMedicRow {
  medic_id: number;
  medic: string;
  nr_facturi: number;
  total: Numeric;
  procent: Numeric | null;
}

interface IncasariCategorieRow {
  categorie: CategorieServiciu | 'medicamente';
  total: Numeric;
  procent: Numeric | null;
}

interface IncasariMetodaRow {
  metoda_plata: MetodaPlata;
  total: Numeric;
  nr_facturi: number;
}

interface OcupareMedicRow {
  medic_id: number;
  medic: string;
  total: number;
  efectuate: number;
  programate: number;
  anulate: number;
  neprezentari: number;
  minute_ocupate: number;
  rata_anulare_pct: Numeric | null;
  rata_neprezentare_pct: Numeric | null;
  grad_ocupare_pct: Numeric | null;
}

interface OcupareSaptamanaRow {
  saptamana: string;
  medic_id: number;
  medic: string;
  total: number;
  efectuate: number;
  anulate: number;
}

interface OcupareZiRow {
  zi_saptamana: number;
  total: number;
}

interface StocRow {
  medicament_id: number;
  denumire: string;
  forma: string | null;
  unitate_masura: string;
  este_vaccin: boolean;
  pret_unitar: Numeric;
  stoc_curent: Numeric;
  stoc_minim: Numeric;
  stare_stoc: StareStoc;
  consum_perioada: Numeric;
  consum_mediu_zi: Numeric;
  zile_acoperire: number | null;
  valoare_stoc: Numeric;
  valoare_consum: Numeric;
  necesar_comanda: Numeric;
}

interface SpecieRow {
  specie_id: number;
  specie: string;
  pacienti_activi: number;
  consultatii: number;
  pacienti_consultati: number;
  venit: Numeric;
  venit_mediu_consultatie: Numeric | null;
}

interface TopServiciuRow {
  specie_id: number;
  specie: string;
  serviciu: string;
  nr: number;
}

const optionalNumber = (value: Numeric | null) => (value === null ? null : toNumber(value));
const periodParams = ({ de, pana }: PerioadaRaportDto) => [de, pana];

/** Sumă de bani fără erori de virgulă mobilă: adunată în bani (subdiviziuni), nu în lei. */
export function sumMoney(values: number[]): number {
  return values.reduce((total, value) => total + Math.round(value * 100), 0) / 100;
}

/** R3: variația față de perioada anterioară, cu o zecimală; `null` dacă anteriorul e 0. */
export function variationPct(total: number, anterior: number): number | null {
  if (anterior === 0) return null;
  const pct = ((total - anterior) / anterior) * 100;
  return (Math.sign(pct) * Math.round(Math.abs(pct) * 10)) / 10;
}

/** R2: sumarul se calculează din rândurile filtrate. */
export function rapeluriSumar(items: RapelDto[]): RapeluriDto['sumar'] {
  return {
    total: items.length,
    restante: items.filter((item) => item.zileRamase < 0).length,
    urmatoarele7Zile: items.filter((item) => item.zileRamase >= 0 && item.zileRamase <= 7).length,
    faraProgramare: items.filter((item) => !item.areProgramare).length,
  };
}

/** R5: sumarul vine din toate rândurile, nu doar din cele care trec de filtrele ecranului. */
export function stocSumar(items: StocRaportDto['items']): StocRaportDto['sumar'] {
  const count = (stare: StareStoc) => items.filter((item) => item.stareStoc === stare).length;
  return {
    critic: count(StareStoc.CRITIC),
    atentie: count(StareStoc.ATENTIE),
    ok: count(StareStoc.OK),
    valoareStoc: sumMoney(items.map((item) => item.valoareStoc)),
    valoareConsum: sumMoney(items.map((item) => item.valoareConsum)),
  };
}

@Injectable()
export class RapoarteService {
  constructor(
    @InjectDataSource() private readonly dataSource: DataSource,
    private readonly programari: ProgramariService,
    private readonly consultatii: ConsultatiiService,
  ) {}

  async tabloDeBord(user: UtilizatorDto): Promise<TabloDeBordDto> {
    const medicId = user.rol === Rol.MEDIC ? user.medicId : null;
    const admin = user.rol === Rol.ADMIN;
    const today = todayInClinic();
    const [indicatori] = await this.dataSource.query<IndicatoriRow[]>(INDICATORI_SQL, [medicId]);
    const programariAzi =
      user.rol === Rol.MEDIC && medicId === null
        ? []
        : await this.programari.calendar(
            Object.assign(new QueryCalendarDto(), { de: today, pana: today }),
            user,
          );
    const consultatiiDeschise =
      user.rol === Rol.RECEPTIE || (user.rol === Rol.MEDIC && medicId === null)
        ? []
        : (
            await this.consultatii.findAll(
              Object.assign(new QueryConsultatiiDto(), {
                page: 1,
                pageSize: CONSULTATII_DESCHISE_LIMIT,
                inchisa: 'false',
                medicId: medicId ?? undefined,
                sort: 'dataOra',
                order: 'asc',
              }),
            )
          ).items;
    const incasariUltimele6Luni = admin ? await this.incasariUltimele6Luni(today) : null;
    return {
      rol: user.rol,
      indicatori: {
        programariAzi: indicatori.programari_azi,
        programariRamaseAzi: indicatori.programari_ramase_azi,
        consultatiiDeschise: indicatori.consultatii_deschise,
        rapeluri7Zile: indicatori.rapeluri_7_zile,
        medicamenteCritice: indicatori.medicamente_critice,
        facturiNeplatite: indicatori.facturi_neplatite,
        totalNeplatit: toNumber(indicatori.total_neplatit),
        incasariLunaCurenta: admin ? toNumber(indicatori.incasari_luna) : null,
        incasariLunaAnterioara: admin ? toNumber(indicatori.incasari_luna_anterioara) : null,
        consultatiiDeFacturat: indicatori.consultatii_de_facturat,
      },
      programariAzi,
      consultatiiDeschise,
      incasariUltimele6Luni,
    };
  }

  async rapeluri(query: QueryRapeluriDto): Promise<RapeluriDto> {
    const rows = await this.dataSource.query<RapelRow[]>(RAPELURI_SQL, [
      query.zile,
      query.includeRestante === 'true',
      query.specieId ?? null,
      query.medicamentId ?? null,
    ]);
    const items = rows.map((row): RapelDto => ({
      vaccinareId: row.vaccinare_id,
      animalId: row.animal_id,
      animalNume: row.animal_nume,
      specieId: row.specie_id,
      specie: row.specie,
      proprietarId: row.proprietar_id,
      proprietar: row.proprietar,
      telefon: row.telefon,
      email: row.email,
      medicamentId: row.medicament_id,
      vaccin: row.vaccin,
      dataAdministrarii: row.data_administrarii,
      dataRapel: row.data_rapel,
      zileRamase: row.zile_ramase,
      areProgramare: row.are_programare,
    }));
    return { items, sumar: rapeluriSumar(items) };
  }

  async incasari(query: QueryPerioadaRaportDto): Promise<IncasariDto> {
    const perioada = resolvePeriod(query, defaultIncasari(todayInClinic()));
    const params = periodParams(perioada);
    return this.snapshot(async (manager) => {
      const [sumar] = await manager.query<IncasariSumarRow[]>(INCASARI_SUMAR_SQL, params);
      const [anterior] = await manager.query<IncasariSumarRow[]>(
        INCASARI_SUMAR_SQL,
        periodParams(previousPeriod(perioada)),
      );
      const luni = await manager.query<IncasariLunaRow[]>(INCASARI_PE_LUNI_SQL, params);
      const medici = await manager.query<IncasariMedicRow[]>(INCASARI_PE_MEDICI_SQL, params);
      const categorii = await manager.query<IncasariCategorieRow[]>(
        INCASARI_PE_CATEGORII_SQL,
        params,
      );
      const metode = await manager.query<IncasariMetodaRow[]>(INCASARI_PE_METODE_SQL, params);
      const totalIncasat = toNumber(sumar.total_incasat);
      const totalPerioadaAnterioara = toNumber(anterior.total_incasat);
      return {
        perioada,
        sumar: {
          totalIncasat,
          nrFacturi: sumar.nr_facturi,
          valoareMedie: toNumber(sumar.valoare_medie),
          totalPerioadaAnterioara,
          variatiePct: variationPct(totalIncasat, totalPerioadaAnterioara),
        },
        peLuni: luni.map((row) => ({
          luna: row.luna,
          total: toNumber(row.total),
          nrFacturi: row.nr_facturi,
        })),
        peMedici: medici.map((row) => ({
          medicId: row.medic_id,
          medic: row.medic,
          total: toNumber(row.total),
          nrFacturi: row.nr_facturi,
          procent: optionalNumber(row.procent) ?? 0,
        })),
        peCategorii: categorii.map((row) => ({
          categorie: row.categorie,
          total: toNumber(row.total),
          procent: optionalNumber(row.procent) ?? 0,
        })),
        peMetode: metode.map((row) => ({
          metodaPlata: row.metoda_plata,
          total: toNumber(row.total),
          nrFacturi: row.nr_facturi,
        })),
      };
    });
  }

  async ocupare(query: QueryOcupareDto): Promise<OcupareDto> {
    const perioada = resolvePeriod(query, defaultOcupare(todayInClinic()));
    const params = [...periodParams(perioada), query.medicId?.length ? query.medicId : null];
    return this.snapshot(async (manager) => {
      const medici = await manager.query<OcupareMedicRow[]>(OCUPARE_MEDICI_SQL, params);
      const saptamani = await manager.query<OcupareSaptamanaRow[]>(
        OCUPARE_PE_SAPTAMANI_SQL,
        params,
      );
      const zile = await manager.query<OcupareZiRow[]>(OCUPARE_PE_ZILE_SQL, params);
      return {
        perioada,
        zileLucratoare: workingDays(perioada),
        medici: medici.map((row) => ({
          medicId: row.medic_id,
          medic: row.medic,
          total: row.total,
          efectuate: row.efectuate,
          programate: row.programate,
          anulate: row.anulate,
          neprezentari: row.neprezentari,
          minuteOcupate: row.minute_ocupate,
          rataAnularePct: optionalNumber(row.rata_anulare_pct),
          rataNeprezentarePct: optionalNumber(row.rata_neprezentare_pct),
          gradOcuparePct: optionalNumber(row.grad_ocupare_pct),
        })),
        peSaptamani: saptamani.map((row) => ({
          saptamana: row.saptamana,
          medicId: row.medic_id,
          medic: row.medic,
          total: row.total,
          efectuate: row.efectuate,
          anulate: row.anulate,
        })),
        peZileSaptamana: zile.map((row) => ({ ziSaptamana: row.zi_saptamana, total: row.total })),
      };
    });
  }

  async stoc(query: QueryStocRaportDto): Promise<StocRaportDto> {
    const perioada = resolvePeriod(query, defaultStoc(todayInClinic()));
    const rows = await this.dataSource.query<StocRow[]>(STOC_SQL, [
      ...periodParams(perioada),
      null,
      null,
    ]);
    const all = rows.map((row) => ({
      medicamentId: row.medicament_id,
      denumire: row.denumire,
      forma: row.forma,
      unitateMasura: row.unitate_masura,
      esteVaccin: row.este_vaccin,
      pretUnitar: toNumber(row.pret_unitar),
      stocCurent: toNumber(row.stoc_curent),
      stocMinim: toNumber(row.stoc_minim),
      stareStoc: row.stare_stoc,
      consumPerioada: toNumber(row.consum_perioada),
      consumMediuZi: toNumber(row.consum_mediu_zi),
      zileAcoperire: row.zile_acoperire,
      valoareStoc: toNumber(row.valoare_stoc),
      valoareConsum: toNumber(row.valoare_consum),
      necesarComanda: toNumber(row.necesar_comanda),
    }));
    const esteVaccin = query.esteVaccin === undefined ? undefined : query.esteVaccin === 'true';
    const items = all.filter(
      (item) =>
        (query.stareStoc === undefined || item.stareStoc === query.stareStoc) &&
        (esteVaccin === undefined || item.esteVaccin === esteVaccin),
    );
    return { perioada, sumar: stocSumar(all), items };
  }

  async specii(query: QueryPerioadaRaportDto): Promise<SpeciiRaportDto> {
    const perioada = resolvePeriod(query, defaultSpecii(todayInClinic()));
    const params = periodParams(perioada);
    return this.snapshot(async (manager) => {
      const specii = await manager.query<SpecieRow[]>(SPECII_SQL, params);
      const top = await manager.query<TopServiciuRow[]>(SPECII_TOP_SERVICII_SQL, params);
      return {
        perioada,
        totalConsultatii: specii.reduce((total, row) => total + row.consultatii, 0),
        specii: specii.map((row) => ({
          specieId: row.specie_id,
          specie: row.specie,
          pacientiActivi: row.pacienti_activi,
          consultatii: row.consultatii,
          pacientiConsultati: row.pacienti_consultati,
          venit: toNumber(row.venit),
          venitMediuConsultatie: optionalNumber(row.venit_mediu_consultatie),
        })),
        topServicii: top.map((row) => ({
          specieId: row.specie_id,
          specie: row.specie,
          serviciu: row.serviciu,
          nr: row.nr,
        })),
      };
    });
  }

  /** Interogările unui raport văd aceleași date (de exemplu Σ peLuni = totalIncasat în R3). */
  private snapshot<T>(work: (manager: EntityManager) => Promise<T>): Promise<T> {
    return this.dataSource.transaction('REPEATABLE READ', work);
  }

  private async incasariUltimele6Luni(today: string) {
    const rows = await this.dataSource.query<IncasariLunaRow[]>(INCASARI_PE_LUNI_SQL, [
      firstDayFiveMonthsBefore(today),
      today,
    ]);
    return rows.map((row) => ({ luna: row.luna, total: toNumber(row.total) }));
  }
}
