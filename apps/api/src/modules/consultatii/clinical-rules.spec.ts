import { BadRequestException, ConflictException, ForbiddenException } from '@nestjs/common';
import { Rol, type UtilizatorDto } from '@vetcare/shared';
import type { EntityManager } from 'typeorm';
import { Medicament } from '../medicamente/medicament.entity';
import {
  assertAuthor,
  decreaseStock,
  formatQuantity,
  lockConsultatie,
  restoreStock,
  validateRapel,
} from './clinical-rules';
import { Consultatie } from './consultatie.entity';

const user = { rol: Rol.MEDIC, medicId: 2 } as UtilizatorDto;

describe('Reguli clinice comune', () => {
  it('BR-23: admin sau medicul propriu, niciodată recepția ori alt medic', () => {
    const value = Object.assign(new Consultatie(), { medicId: 2 });
    expect(() => assertAuthor(value, user)).not.toThrow();
    expect(() => assertAuthor(value, { ...user, rol: Rol.ADMIN })).not.toThrow();
    expect(() => assertAuthor(value, { ...user, medicId: 3 })).toThrow(ForbiddenException);
    expect(() => assertAuthor(value, { ...user, rol: Rol.RECEPTIE })).toThrow(
      'Puteți modifica doar consultațiile proprii.',
    );
  });

  it('BR-23 înainte de BR-24: nu divulgă starea unei consultații fără drept de modificare', async () => {
    const findOne = jest.fn().mockResolvedValue({ medicId: 3, inchisa: true });
    const manager = { getRepository: () => ({ findOne }) } as unknown as EntityManager;
    await expect(lockConsultatie(manager, 1, user)).rejects.toBeInstanceOf(ForbiddenException);
    expect(findOne).toHaveBeenCalledWith({ where: { id: 1 }, lock: { mode: 'pessimistic_write' } });
  });

  it('BR-24: refuză închisă, excepție explicită numai pentru redeschidere', async () => {
    const manager = {
      getRepository: () => ({ findOne: async () => ({ medicId: 2, inchisa: true }) }),
    } as unknown as EntityManager;
    await expect(lockConsultatie(manager, 1, user)).rejects.toThrow('Consultația este închisă.');
    await expect(lockConsultatie(manager, 1, user, true)).resolves.toMatchObject({ inchisa: true });
  });

  it.each([undefined, null, '2026-11-11'])(
    'BR-32: permite rapel ulterior sau absent %s',
    (booster) => {
      expect(() => validateRapel('2026-11-10', booster)).not.toThrow();
    },
  );

  it.each(['2026-11-10', '2026-11-09'])('BR-32: refuză rapel egal/anterior %s', (booster) => {
    expect(() => validateRapel('2026-11-10', booster)).toThrow(
      'Data rapelului trebuie să fie după data administrării.',
    );
  });

  it('BR-29: decrement atomic interpretează [rows,count] real, nu lungimea tuplei', async () => {
    const query = jest.fn().mockResolvedValue([[{ stoc_curent: '0.00' }], 1]);
    const manager = { query } as unknown as EntityManager;
    const medicine = Object.assign(new Medicament(), {
      id: 3,
      denumire: 'Amoxicilină',
      stocCurent: 0.5,
      unitateMasura: 'ml',
    });
    await expect(decreaseStock(manager, medicine, 0.5)).resolves.toBeUndefined();
    expect(query).toHaveBeenCalledWith(
      expect.stringContaining('stoc_curent >= $1::numeric'),
      [0.5, 3],
    );
    query.mockResolvedValue([[], 0]);
    await expect(decreaseStock(manager, medicine, 1)).rejects.toThrow(
      'Stoc insuficient pentru Amoxicilină: disponibil 0,5 ml.',
    );
    await expect(decreaseStock(manager, medicine, 1)).rejects.toBeInstanceOf(ConflictException);
  });

  it('BR-29: restaurarea permite medicament inactiv și previne overflow înainte de UPDATE', async () => {
    const query = jest.fn().mockResolvedValue([[], 0]);
    const findOne = jest.fn().mockResolvedValue({ id: 3, activ: false });
    const manager = { query, getRepository: () => ({ findOne }) } as unknown as EntityManager;
    await expect(restoreStock(manager, 3, 0.5)).rejects.toBeInstanceOf(BadRequestException);
    expect(query).toHaveBeenCalledWith(
      expect.stringContaining('stoc_curent + $1::numeric <= 99999999.99'),
      [0.5, 3],
    );
    query.mockResolvedValue([[{ stoc_curent: '1.00' }], 1]);
    await expect(restoreStock(manager, 3, 0.5)).resolves.toBeUndefined();
  });

  it('BR-29: afișează stocul disponibil în format românesc', () => {
    expect(formatQuantity(9.5)).toBe('9,5');
    expect(formatQuantity(0.25)).toBe('0,25');
    expect(formatQuantity(12)).toBe('12');
  });
});
