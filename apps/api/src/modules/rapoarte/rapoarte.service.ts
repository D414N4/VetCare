import { Injectable } from '@nestjs/common';
import { InjectDataSource } from '@nestjs/typeorm';
import { DataSource } from 'typeorm';
import { Rol, type TabloDeBordDto, type UtilizatorDto } from '@vetcare/shared';
import { toNumber } from '../../common/numeric';
import { todayInClinic } from '../../common/time';
import dayjs from 'dayjs';
import { QueryConsultatiiDto } from '../consultatii/dto/consultatii.dto';
import { ConsultatiiService } from '../consultatii/consultatii.service';
import { QueryCalendarDto } from '../programari/dto/query-programari.dto';
import { ProgramariService } from '../programari/programari.service';

export const CONSULTATII_DESCHISE_LIMIT = 10;

interface IndicatoriRow {
  programari_azi: number;
  programari_ramase_azi: number;
  consultatii_deschise: number;
  rapeluri_7_zile: number;
  medicamente_critice: number;
  facturi_neplatite: number;
  total_neplatit: string;
  incasari_luna: string;
  incasari_luna_anterioara: string;
  consultatii_de_facturat: number;
}

/** Indicatorii din docs/RAPOARTE.md §7; `$1` este medicul pentru rolul medic, altfel null. */
const INDICATORI_SQL = `
SELECT
  (SELECT count(*) FROM programari
    WHERE (data_ora AT TIME ZONE 'Europe/Bucharest')::date = current_date AND status <> 'anulata'
      AND ($1::int IS NULL OR medic_id = $1))::int AS programari_azi,
  (SELECT count(*) FROM programari
    WHERE (data_ora AT TIME ZONE 'Europe/Bucharest')::date = current_date AND status = 'programata'
      AND data_ora >= now() AND ($1::int IS NULL OR medic_id = $1))::int AS programari_ramase_azi,
  (SELECT count(*) FROM consultatii
    WHERE NOT inchisa AND ($1::int IS NULL OR medic_id = $1))::int AS consultatii_deschise,
  (SELECT count(*) FROM v_rapeluri
    WHERE data_rapel BETWEEN current_date AND current_date + 7)::int AS rapeluri_7_zile,
  (SELECT count(*) FROM v_stoc_medicamente WHERE stare_stoc = 'critic')::int AS medicamente_critice,
  (SELECT count(*) FROM facturi WHERE status = 'emisa')::int AS facturi_neplatite,
  (SELECT coalesce(sum(total), 0) FROM facturi WHERE status = 'emisa') AS total_neplatit,
  (SELECT coalesce(sum(total), 0) FROM facturi
    WHERE status = 'platita' AND date_trunc('month', data_platii) = date_trunc('month', now()))
    AS incasari_luna,
  (SELECT coalesce(sum(total), 0) FROM facturi
    WHERE status = 'platita'
      AND date_trunc('month', data_platii) = date_trunc('month', now()) - interval '1 month')
    AS incasari_luna_anterioara,
  (SELECT count(*) FROM consultatii c
    WHERE c.inchisa AND NOT EXISTS (
      SELECT 1 FROM facturi f WHERE f.consultatie_id = c.id AND f.status <> 'anulata'))::int
    AS consultatii_de_facturat`;

/** Interogarea „pe luni” din R3 (docs/RAPOARTE.md), pe ultimele 6 luni calendaristice. */
const INCASARI_PE_LUNI_SQL = `
SELECT to_char(l.luna, 'YYYY-MM') AS luna, coalesce(sum(v.valoare), 0) AS total
FROM generate_series(date_trunc('month', $1::date), date_trunc('month', $2::date), interval '1 month') AS l(luna)
LEFT JOIN v_linii_venit v ON date_trunc('month', v.zi_plata) = l.luna AND v.zi_plata BETWEEN $1 AND $2
GROUP BY l.luna
ORDER BY l.luna`;

export const firstDayFiveMonthsBefore = (today: string) =>
  dayjs(today, 'YYYY-MM-DD').subtract(5, 'month').startOf('month').format('YYYY-MM-DD');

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
    const incasariUltimele6Luni = admin ? await this.incasariPeLuni(today) : null;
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

  private async incasariPeLuni(today: string) {
    const rows = await this.dataSource.query<{ luna: string; total: string }[]>(
      INCASARI_PE_LUNI_SQL,
      [firstDayFiveMonthsBefore(today), today],
    );
    return rows.map((row) => ({ luna: row.luna, total: toNumber(row.total) }));
  }
}
