import { ConflictException, NotFoundException } from '@nestjs/common';
import {
  LINII_FACTURA_INDISPONIBILE,
  StatusFactura,
  type FacturaDto,
  type LinieFacturaDto,
} from '@vetcare/shared';
import type { DataSource, EntityManager, EntityTarget, ObjectLiteral } from 'typeorm';
import { Consultatie } from '../consultatii/consultatie.entity';
import type { ConsultatiiService } from '../consultatii/consultatii.service';
import type { PdfService } from '../pdf/pdf.service';
import { facturaContent, MENTIUNE_FACTURA } from '../pdf/templates/factura';
import { Factura } from './factura.entity';
import {
  EMITERE_NEPERMISA,
  FacturiService,
  formatNumarFactura,
  liniiFactura,
  TOTAL_PREA_MARE,
  TRANZITIE_NEPERMISA,
} from './facturi.service';

describe('FacturiService', () => {
  let consultatie: Consultatie | null;
  let factura: Factura | null;
  let activeExists: boolean;
  let activeFilter: { status: string; params: Record<string, unknown> } | null;
  let totals: { total: string; valid: boolean; acum: Date };
  let sequence: number;
  let sql: string[];
  let saved: Factura[];
  let service: FacturiService;

  beforeEach(() => {
    consultatie = Object.assign(new Consultatie(), { id: 9, inchisa: true });
    factura = null;
    activeExists = false;
    activeFilter = null;
    totals = { total: '105.04', valid: true, acum: new Date('2026-11-10T09:00:00Z') };
    sequence = 124;
    sql = [];
    saved = [];
    const repositories = new Map<EntityTarget<ObjectLiteral>, object>([
      [Consultatie, { findOne: jest.fn(async () => consultatie) }],
      [
        Factura,
        {
          findOne: jest.fn(async () => factura),
          create: jest.fn((input: Partial<Factura>) => Object.assign(new Factura(), input)),
          save: jest.fn(async (input: Factura) => {
            saved.push({ ...input });
            return Object.assign(input, { id: input.id ?? 500 });
          }),
          createQueryBuilder: jest.fn(() => {
            const builder: { where: jest.Mock; andWhere: jest.Mock; getExists: jest.Mock } = {
              where: jest.fn(() => builder),
              andWhere: jest.fn((status: string, params: Record<string, unknown>) => {
                activeFilter = { status, params };
                return builder;
              }),
              getExists: jest.fn(async () => activeExists),
            };
            return builder;
          }),
        },
      ],
    ]);
    const manager = {
      getRepository: (entity: EntityTarget<ObjectLiteral>) => repositories.get(entity),
      query: jest.fn(async (text: string) => {
        sql.push(text);
        if (text.includes('nextval')) return [{ valoare: String(sequence) }];
        return [totals];
      }),
    } as unknown as EntityManager;
    const dataSource = {
      transaction: jest.fn(async (...args: unknown[]) => {
        const callback = args[args.length - 1] as (value: EntityManager) => Promise<unknown>;
        return callback(manager);
      }),
    } as unknown as DataSource;
    service = new FacturiService(dataSource, {} as ConsultatiiService, {} as PdfService);
    jest.spyOn(service, 'findOne').mockResolvedValue({ id: 500 } as FacturaDto);
  });

  it('BR-40: emite factura doar pentru o consultație închisă', async () => {
    consultatie!.inchisa = false;
    await expect(service.create({ consultatieId: 9 })).rejects.toThrow(
      new ConflictException(EMITERE_NEPERMISA),
    );
    expect(saved).toHaveLength(0);
    expect(sql.some((text) => text.includes('nextval'))).toBe(false);
  });

  it('BR-40: refuză a doua factură activă pentru aceeași consultație', async () => {
    activeExists = true;
    await expect(service.create({ consultatieId: 9 })).rejects.toThrow(EMITERE_NEPERMISA);
    expect(saved).toHaveLength(0);
  });

  it('BR-40: consultația inexistentă dă 404', async () => {
    consultatie = null;
    await expect(service.create({ consultatieId: 9 })).rejects.toBeInstanceOf(NotFoundException);
  });

  it('BR-41: totalul este calculat în SQL din servicii și doar din prescripțiile eliberate', async () => {
    await service.create({ consultatieId: 9 });
    const totalSql = sql.find((text) => text.includes('WITH linii'))!;
    expect(totalSql).toContain('FROM servicii_prestate');
    expect(totalSql).toMatch(/FROM prescriptii WHERE consultatie_id = \$1 AND eliberat/);
    expect(totalSql).toContain('round(cantitate * pret_aplicat, 2)');
    expect(saved[0]).toMatchObject({
      total: 105.04,
      status: StatusFactura.EMISA,
      consultatieId: 9,
    });
  });

  it('BR-41: totalul 0 este valid, iar depășirea coloanei numeric(10,2) este refuzată', async () => {
    totals = { ...totals, total: '0', valid: true };
    await service.create({ consultatieId: 9 });
    expect(saved[0].total).toBe(0);
    totals = { ...totals, total: '100000000.00', valid: false };
    await expect(service.create({ consultatieId: 9 })).rejects.toThrow(TOTAL_PREA_MARE);
    expect(saved).toHaveLength(1);
  });

  it('BR-42: numărul are formatul VC-AAAA-NNNNNN din secvență, cu anul emiterii în fusul RO', async () => {
    await service.create({ consultatieId: 9 });
    expect(saved[0].numar).toBe('VC-2026-000124');
    expect(saved[0].dataEmiterii).toEqual(totals.acum);
    expect(formatNumarFactura(7, new Date('2026-12-31T22:30:00Z'))).toBe('VC-2027-000007');
    expect(formatNumarFactura(1234567, new Date('2026-06-01T10:00:00Z'))).toBe('VC-2026-1234567');
  });

  it('BR-42: numerotarea continuă nu se resetează anual și nu consumă secvența la refuz', async () => {
    activeExists = true;
    await expect(service.create({ consultatieId: 9 })).rejects.toThrow(ConflictException);
    expect(sql.some((text) => text.includes('nextval'))).toBe(false);
    activeExists = false;
    sequence = 2261;
    totals = { ...totals, acum: new Date('2027-01-01T08:00:00Z') };
    await service.create({ consultatieId: 9 });
    expect(saved[0].numar).toBe('VC-2027-002261');
  });

  function invoice(status: StatusFactura) {
    factura = Object.assign(new Factura(), {
      id: 500,
      status,
      metodaPlata: null,
      dataPlatii: null,
      motivAnulare: null,
    });
    return factura;
  }

  it('BR-43: emisa → platita cere metoda și setează data plății', async () => {
    const value = invoice(StatusFactura.EMISA);
    await service.pay(500, 'card');
    expect(value).toMatchObject({ status: StatusFactura.PLATITA, metodaPlata: 'card' });
    expect(value.dataPlatii).toBeInstanceOf(Date);
  });

  it('BR-43: plata unei facturi plătite sau anulate este o tranziție nepermisă', async () => {
    for (const status of [StatusFactura.PLATITA, StatusFactura.ANULATA]) {
      invoice(status);
      await expect(service.pay(500, 'numerar')).rejects.toThrow(
        new ConflictException(TRANZITIE_NEPERMISA),
      );
    }
    expect(saved).toHaveLength(0);
  });

  it('BR-43: emisa și platita se pot anula cu motiv; anulata este finală', async () => {
    for (const status of [StatusFactura.EMISA, StatusFactura.PLATITA]) {
      const value = invoice(status);
      await service.cancel(500, 'Client greșit facturat');
      expect(value).toMatchObject({
        status: StatusFactura.ANULATA,
        motivAnulare: 'Client greșit facturat',
      });
    }
    invoice(StatusFactura.ANULATA);
    await expect(service.cancel(500, 'Încă o dată')).rejects.toThrow(TRANZITIE_NEPERMISA);
  });

  it('BR-43: factura inexistentă dă 404 la plată și anulare', async () => {
    await expect(service.pay(1, 'card')).rejects.toBeInstanceOf(NotFoundException);
    await expect(service.cancel(1, 'Motiv valid')).rejects.toBeInstanceOf(NotFoundException);
  });

  it('BR-44: după anulare, consultația poate fi refacturată cu număr nou', async () => {
    await service.create({ consultatieId: 9 });
    expect(activeFilter).toEqual({
      status: 'f.status <> :anulata',
      params: { anulata: StatusFactura.ANULATA },
    });
    sequence = 125;
    await service.create({ consultatieId: 9 });
    expect(saved.map((item) => item.numar)).toEqual(['VC-2026-000124', 'VC-2026-000125']);
  });

  it('BR-45: PDF-ul menționează că documentul este intern, fără valoare fiscală', () => {
    const content = facturaContent({
      factura: {
        id: 1,
        numar: 'VC-2026-000001',
        dataEmiterii: '2026-11-10T09:00:00.000Z',
        total: 10.08,
        status: StatusFactura.ANULATA,
        metodaPlata: null,
        dataPlatii: null,
        consultatieId: 9,
        animal: { id: 1, nume: 'Tigrișor', specie: 'Pisică' },
        proprietar: { id: 1, nume: 'Marin', prenume: 'Ioana', telefon: '0722123456' },
        medic: { id: 1, nume: 'Popescu', prenume: 'Ana' },
        motivAnulare: 'Date greșite',
        linii: [
          {
            tip: 'medicament',
            denumire: 'Meloxicam',
            cantitate: 0.5,
            unitate: 'ml',
            pretUnitar: 20.15,
            valoare: 10.08,
          },
        ],
        consultatie: { id: 9, dataOra: '2026-11-10T08:00:00.000Z', diagnostic: null },
      },
      adresaClient: null,
      clinica: { nume: 'VetCare', adresa: 'Adresă', telefon: '021', email: 'a@b.ro' },
    });
    const text = JSON.stringify(content);
    expect(MENTIUNE_FACTURA).toBe('Document intern, fără valoare fiscală. Prețurile includ TVA.');
    expect(text).toContain(MENTIUNE_FACTURA);
    expect(text).toContain('ANULATĂ');
    expect(text).toContain('Motiv: Date greșite');
    expect(text).toContain('10,08');
    expect(text).toContain('Total: 10,08 lei');
  });

  it('BR-44: factura anulată nu preia liniile consultației modificate după refacturare', () => {
    const linie = (valoare: number): LinieFacturaDto => ({
      tip: 'serviciu',
      denumire: 'Consultație generală',
      cantitate: 1,
      unitate: 'buc',
      pretUnitar: valoare,
      valoare,
    });
    const actuale = [linie(150), linie(100.1)];
    expect(liniiFactura(StatusFactura.ANULATA, 250.1, actuale)).toBe(actuale);
    expect(liniiFactura(StatusFactura.ANULATA, 150, actuale)).toEqual([]);
    expect(liniiFactura(StatusFactura.EMISA, 150, actuale)).toBe(actuale);
    expect(liniiFactura(StatusFactura.PLATITA, 150, actuale)).toBe(actuale);
  });

  it('BR-44, BR-45: PDF-ul facturii anulate fără linii explică lipsa lor', () => {
    const text = JSON.stringify(
      facturaContent({
        factura: {
          id: 1,
          numar: 'VC-2026-000001',
          dataEmiterii: '2026-11-10T09:00:00.000Z',
          total: 150,
          status: StatusFactura.ANULATA,
          metodaPlata: null,
          dataPlatii: null,
          consultatieId: 9,
          animal: { id: 1, nume: 'Tigrișor', specie: 'Pisică' },
          proprietar: { id: 1, nume: 'Marin', prenume: 'Ioana', telefon: '0722123456' },
          medic: { id: 1, nume: 'Popescu', prenume: 'Ana' },
          motivAnulare: 'Date greșite',
          linii: [],
          consultatie: { id: 9, dataOra: '2026-11-10T08:00:00.000Z', diagnostic: null },
        },
        adresaClient: null,
        clinica: { nume: 'VetCare', adresa: 'Adresă', telefon: '021', email: 'a@b.ro' },
      }),
    );
    expect(text).toContain(LINII_FACTURA_INDISPONIBILE);
    expect(text).toContain('Total: 150,00 lei');
  });
});
