import { Rol, type UtilizatorDto } from '@vetcare/shared';
import type { DataSource } from 'typeorm';
import type { ConsultatiiService } from '../consultatii/consultatii.service';
import type { ProgramariService } from '../programari/programari.service';
import { firstDayFiveMonthsBefore, RapoarteService } from './rapoarte.service';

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
