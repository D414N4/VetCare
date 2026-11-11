import { ConflictException, Injectable, NotFoundException } from '@nestjs/common';
import {
  StatusFactura,
  type ConsultatieListItemDto,
  type FacturaDto,
  type FacturaListItemDto,
  type FacturiPageDto,
  type LinieFacturaDto,
  type MetodaPlata,
  type UtilizatorDto,
} from '@vetcare/shared';
import { DataSource, type EntityManager } from 'typeorm';
import { toNumber } from '../../common/numeric';
import { applySearch, applySort, paginate } from '../../common/pagination';
import { clinicDayBounds, toClinicDate, validateDateRange } from '../../common/time';
import { Consultatie } from '../consultatii/consultatie.entity';
import { ConsultatiiService } from '../consultatii/consultatii.service';
import { QueryConsultatiiDto } from '../consultatii/dto/consultatii.dto';
import { Proprietar } from '../proprietari/proprietar.entity';
import { PdfService } from '../pdf/pdf.service';
import { facturaContent } from '../pdf/templates/factura';
import { CreateFacturaDto } from './dto/create-factura.dto';
import { QueryFacturiDto } from './dto/query-facturi.dto';
import { Factura } from './factura.entity';

export const EMITERE_NEPERMISA =
  'Factura se emite doar pentru o consultație închisă, fără altă factură activă.';
export const TRANZITIE_NEPERMISA = 'Tranziție de status nepermisă.';
export const TOTAL_PREA_MARE = 'Totalul facturii depășește valoarea maximă acceptată.';
const NOT_FOUND = 'Factura nu a fost găsită.';
const DE_EMIS_LIMIT = 100;

const cents = (value: number) => Math.round(value * 100);

/**
 * Liniile se citesc live din consultație (API.md §14). După anulare consultația poate fi
 * modificată și refacturată (BR-44); atunci liniile actuale nu mai descriu factura anulată,
 * așa că nu se mai afișează.
 */
export function liniiFactura(
  status: StatusFactura,
  total: number,
  linii: LinieFacturaDto[],
): LinieFacturaDto[] {
  if (status !== StatusFactura.ANULATA) return linii;
  const sum = linii.reduce((acc, linie) => acc + cents(linie.valoare), 0);
  return sum === cents(total) ? linii : [];
}

export function formatNumarFactura(sequence: number, issuedAt: Date): string {
  return `VC-${toClinicDate(issuedAt).slice(0, 4)}-${String(sequence).padStart(6, '0')}`;
}

@Injectable()
export class FacturiService {
  constructor(
    private readonly dataSource: DataSource,
    private readonly consultatii: ConsultatiiService,
    private readonly pdf: PdfService,
  ) {}

  private queryBuilder(manager: EntityManager) {
    return manager
      .getRepository(Factura)
      .createQueryBuilder('f')
      .innerJoinAndSelect('f.consultatie', 'c')
      .innerJoinAndSelect('c.animal', 'a')
      .innerJoinAndSelect('a.specie', 's')
      .innerJoinAndSelect('a.proprietar', 'owner')
      .innerJoinAndSelect('c.medic', 'm');
  }

  private toListItem(value: Factura): FacturaListItemDto {
    const { animal, medic } = value.consultatie;
    return {
      id: value.id,
      numar: value.numar,
      dataEmiterii: value.dataEmiterii.toISOString(),
      total: toNumber(value.total),
      status: value.status,
      metodaPlata: value.metodaPlata,
      dataPlatii: value.dataPlatii?.toISOString() ?? null,
      consultatieId: value.consultatieId,
      animal: { id: animal.id, nume: animal.nume, specie: animal.specie.denumire },
      proprietar: {
        id: animal.proprietar.id,
        nume: animal.proprietar.nume,
        prenume: animal.proprietar.prenume,
        telefon: animal.proprietar.telefon,
      },
      medic: { id: medic.id, nume: medic.nume, prenume: medic.prenume },
    };
  }

  async findAll(query: QueryFacturiDto): Promise<FacturiPageDto> {
    validateDateRange(query.de, query.pana);
    const builder = this.queryBuilder(this.dataSource.manager);
    if (query.status?.length)
      builder.andWhere('f.status IN (:...status)', { status: query.status });
    if (query.metodaPlata)
      builder.andWhere('f.metodaPlata = :metodaPlata', { metodaPlata: query.metodaPlata });
    if (query.proprietarId !== undefined)
      builder.andWhere('owner.id = :proprietarId', { proprietarId: query.proprietarId });
    if (query.de)
      builder.andWhere('f.dataEmiterii >= :start', { start: clinicDayBounds(query.de).start });
    if (query.pana)
      builder.andWhere('f.dataEmiterii < :end', { end: clinicDayBounds(query.pana).end });
    applySearch(builder, query.search, ['f.numar', 'owner.nume', 'owner.prenume', 'a.nume']);
    const summary = await builder
      .clone()
      .select(`COALESCE(sum(f.total) FILTER (WHERE f.status = 'emisa'), 0)::text`, 'emise')
      .addSelect(`COALESCE(sum(f.total) FILTER (WHERE f.status = 'platita'), 0)::text`, 'platite')
      .getRawOne<{ emise: string; platite: string }>();
    applySort(
      builder,
      query,
      { dataEmiterii: 'f.dataEmiterii', numar: 'f.numar', total: 'f.total' },
      'dataEmiterii',
      'desc',
    );
    const result = await paginate(builder, query);
    return {
      ...result,
      items: result.items.map((item) => this.toListItem(item)),
      sumar: {
        totalEmise: toNumber(summary?.emise ?? '0'),
        totalPlatite: toNumber(summary?.platite ?? '0'),
      },
    };
  }

  async deEmis(): Promise<ConsultatieListItemDto[]> {
    const query = Object.assign(new QueryConsultatiiDto(), {
      page: 1,
      pageSize: DE_EMIS_LIMIT,
      inchisa: 'true',
      facturata: 'false',
      sort: 'dataOra',
      order: 'desc',
    });
    return (await this.consultatii.findAll(query)).items;
  }

  private snapshot<T>(work: (manager: EntityManager) => Promise<T>): Promise<T> {
    // Header, lines and owner come from separate queries, so they share one snapshot.
    return this.dataSource.transaction('REPEATABLE READ', async (manager) => {
      await manager.query('SET TRANSACTION READ ONLY');
      return work(manager);
    });
  }

  get(id: number): Promise<FacturaDto> {
    return this.snapshot((manager) => this.findOne(id, manager));
  }

  async findOne(id: number, manager: EntityManager): Promise<FacturaDto> {
    const value = await this.queryBuilder(manager).where('f.id = :id', { id }).getOne();
    if (!value) throw new NotFoundException(NOT_FOUND);
    // Services first, then dispensed medicines (RAPOARTE §8.2).
    const lines: {
      tip: LinieFacturaDto['tip'];
      denumire: string;
      cantitate: string;
      unitate: string;
      pret: string;
      valoare: string;
    }[] = await manager.query(
      `SELECT * FROM (
         SELECT 'serviciu' AS tip, sp.id, s.denumire, sp.cantitate::text AS cantitate, 'buc' AS unitate,
                sp.pret_aplicat::text AS pret, round(sp.cantitate * sp.pret_aplicat, 2)::text AS valoare
         FROM servicii_prestate sp JOIN servicii s ON s.id = sp.serviciu_id
         WHERE sp.consultatie_id = $1
         UNION ALL
         SELECT 'medicament', p.id, m.denumire, p.cantitate::text, m.unitate_masura,
                p.pret_aplicat::text, round(p.cantitate * p.pret_aplicat, 2)::text
         FROM prescriptii p JOIN medicamente m ON m.id = p.medicament_id
         WHERE p.consultatie_id = $1 AND p.eliberat
       ) linii ORDER BY tip = 'medicament', id`,
      [value.consultatieId],
    );
    const linii = lines.map((line): LinieFacturaDto => ({
      tip: line.tip,
      denumire: line.denumire,
      cantitate: toNumber(line.cantitate),
      unitate: line.unitate,
      pretUnitar: toNumber(line.pret),
      valoare: toNumber(line.valoare),
    }));
    return {
      ...this.toListItem(value),
      motivAnulare: value.motivAnulare,
      linii: liniiFactura(value.status, toNumber(value.total), linii),
      consultatie: {
        id: value.consultatie.id,
        dataOra: value.consultatie.dataOra.toISOString(),
        diagnostic: value.consultatie.diagnostic,
      },
    };
  }

  create(dto: CreateFacturaDto): Promise<FacturaDto> {
    return this.dataSource.transaction(async (manager) => {
      const consultatie = await manager.getRepository(Consultatie).findOne({
        where: { id: dto.consultatieId },
        lock: { mode: 'pessimistic_write' },
      });
      if (!consultatie) throw new NotFoundException('Consultația nu a fost găsită.');
      const active = await manager
        .getRepository(Factura)
        .createQueryBuilder('f')
        .where('f.consultatieId = :id', { id: consultatie.id })
        .andWhere('f.status <> :anulata', { anulata: StatusFactura.ANULATA })
        .getExists();
      if (!consultatie.inchisa || active) throw new ConflictException(EMITERE_NEPERMISA);
      const [computed]: { total: string; valid: boolean; numar: string; acum: Date }[] =
        await manager.query(
          `WITH linii AS (
             SELECT round(cantitate * pret_aplicat, 2) AS valoare FROM servicii_prestate WHERE consultatie_id = $1
             UNION ALL
             SELECT round(cantitate * pret_aplicat, 2) FROM prescriptii WHERE consultatie_id = $1 AND eliberat
           )
           SELECT COALESCE(sum(valoare), 0)::text AS total,
                  COALESCE(sum(valoare), 0) <= 99999999.99 AS valid,
                  now() AS acum
           FROM linii`,
          [consultatie.id],
        );
      if (!computed.valid) throw new ConflictException(TOTAL_PREA_MARE);
      // The sequence is consumed only after every rule passed, so refused emissions leave no gaps.
      const [{ valoare }]: { valoare: string }[] = await manager.query(
        `SELECT nextval('facturi_numar_seq')::text AS valoare`,
      );
      const issuedAt = new Date(computed.acum);
      const repository = manager.getRepository(Factura);
      const saved = await repository.save(
        repository.create({
          consultatieId: consultatie.id,
          numar: formatNumarFactura(Number(valoare), issuedAt),
          dataEmiterii: issuedAt,
          total: toNumber(computed.total),
          status: StatusFactura.EMISA,
          metodaPlata: null,
          dataPlatii: null,
          motivAnulare: null,
        }),
      );
      return this.findOne(saved.id, manager);
    });
  }

  private transition(
    id: number,
    from: StatusFactura[],
    apply: (factura: Factura, now: Date) => void,
  ): Promise<FacturaDto> {
    return this.dataSource.transaction(async (manager) => {
      const repository = manager.getRepository(Factura);
      const factura = await repository.findOne({
        where: { id },
        lock: { mode: 'pessimistic_write' },
      });
      if (!factura) throw new NotFoundException(NOT_FOUND);
      if (!from.includes(factura.status)) throw new ConflictException(TRANZITIE_NEPERMISA);
      apply(factura, new Date());
      await repository.save(factura);
      return this.findOne(id, manager);
    });
  }

  pay(id: number, metodaPlata: MetodaPlata): Promise<FacturaDto> {
    return this.transition(id, [StatusFactura.EMISA], (factura, now) => {
      factura.status = StatusFactura.PLATITA;
      factura.metodaPlata = metodaPlata;
      factura.dataPlatii = now;
    });
  }

  cancel(id: number, motiv: string): Promise<FacturaDto> {
    return this.transition(id, [StatusFactura.EMISA, StatusFactura.PLATITA], (factura) => {
      factura.status = StatusFactura.ANULATA;
      factura.motivAnulare = motiv;
    });
  }

  async pdfDocument(
    id: number,
    user: UtilizatorDto,
  ): Promise<{ filename: string; content: Buffer }> {
    const { factura, adresaClient } = await this.snapshot(async (manager) => {
      const value = await this.findOne(id, manager);
      const owner = await manager
        .getRepository(Proprietar)
        .findOneByOrFail({ id: value.proprietar.id });
      return { factura: value, adresaClient: owner.adresa };
    });
    const definition = this.pdf.definition(
      facturaContent({ factura, adresaClient, clinica: this.pdf.clinica }),
      user.numeComplet,
      `Factura ${factura.numar}`,
    );
    return { filename: `Factura-${factura.numar}.pdf`, content: await this.pdf.render(definition) };
  }
}
