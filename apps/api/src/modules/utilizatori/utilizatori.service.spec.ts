import { DataSource } from 'typeorm';
import { compare, getRounds } from 'bcrypt';
import { Rol, type UtilizatorDto } from '@vetcare/shared';
import { UtilizatoriService } from './utilizatori.service';
import { Utilizator } from './utilizator.entity';
import { Medic } from '../medici/medic.entity';
import { mockTransactions } from '../../../test/transaction-mock';
import { createValidationPipe } from '../../common/validation';
import { CreateUtilizatorDto } from './dto/create-utilizator.dto';
import { UpdateUtilizatorDto } from './dto/update-utilizator.dto';

describe('UtilizatoriService', () => {
  let dataSource: DataSource;
  let service: UtilizatoriService;
  const account = (overrides: Partial<Utilizator> = {}) =>
    Object.assign(new Utilizator(), {
      id: 9,
      email: 'demo@exemplu.ro',
      numeComplet: 'Cont demonstrativ',
      rol: Rol.RECEPTIE,
      medicId: null,
      medic: null,
      activ: true,
      creatLa: new Date('2026-11-10T07:00:00Z'),
      ...overrides,
    });
  const doctor = (active = true) =>
    Object.assign(new Medic(), {
      id: 6,
      nume: 'Demo',
      prenume: 'Ana',
      activ: active,
    });
  const input = {
    email: 'DEMO@EXEMPLU.RO ',
    numeComplet: 'Cont demonstrativ',
    rol: Rol.RECEPTIE,
    parola: 'Parola123!',
  };
  const actor: UtilizatorDto = {
    id: 1,
    email: 'admin@vetcare.ro',
    numeComplet: 'Administrator',
    rol: Rol.ADMIN,
    medicId: null,
    medic: null,
    activ: true,
    creatLa: '2026-11-10T07:00:00Z',
  };

  beforeEach(() => {
    dataSource = new DataSource({ type: 'postgres' });
    mockTransactions(dataSource);
    const repository = dataSource.getRepository(Utilizator);
    jest
      .spyOn(repository, 'create')
      .mockImplementation((value) => Object.assign(new Utilizator(), value));
    jest.spyOn(repository, 'save').mockResolvedValue(account());
    jest.spyOn(repository, 'findOneOrFail').mockResolvedValue(account());
    service = new UtilizatoriService(repository, dataSource);
  });
  afterEach(() => jest.restoreAllMocks());

  it('BR-60: normalizează emailul și nu expune niciodată hash-ul', async () => {
    const result = await service.create(input);
    expect(dataSource.getRepository(Utilizator).save).toHaveBeenCalledWith(
      expect.objectContaining({ email: 'demo@exemplu.ro' }),
    );
    expect(result).not.toHaveProperty('parolaHash');
  });

  it('BR-61: cere un medic activ fără alt cont', async () => {
    const medici = dataSource.getRepository(Medic);
    const users = dataSource.getRepository(Utilizator);
    const findDoctor = jest.spyOn(medici, 'findOne').mockResolvedValue(doctor());
    const findUser = jest.spyOn(users, 'findOne').mockResolvedValue(null);
    await expect(service.create({ ...input, rol: Rol.MEDIC })).rejects.toThrow(
      'Selectați un medic activ fără cont.',
    );
    findDoctor.mockResolvedValueOnce(doctor(false));
    await expect(service.create({ ...input, rol: Rol.MEDIC, medicId: 6 })).rejects.toThrow(
      'Selectați un medic activ fără cont.',
    );
    findUser.mockResolvedValueOnce(account({ medicId: 6 }));
    await expect(service.create({ ...input, rol: Rol.MEDIC, medicId: 6 })).rejects.toThrow(
      'Selectați un medic activ fără cont.',
    );
    await expect(service.create({ ...input, rol: Rol.MEDIC, medicId: 6 })).resolves.toMatchObject({
      id: 9,
    });
    expect(findDoctor).toHaveBeenCalledWith({
      where: { id: 6 },
      lock: { mode: 'pessimistic_write' },
    });
  });

  it('BR-61: interzice asocierea unui medic la admin sau recepție', async () => {
    await expect(service.create({ ...input, medicId: 6 })).rejects.toThrow(
      'Selectați un medic activ fără cont.',
    );
  });

  it('BR-62: salvează bcrypt cost 10, nu parola clară', async () => {
    await service.create(input);
    const saved = jest.mocked(dataSource.getRepository(Utilizator).save).mock.calls[0][0];
    if (Array.isArray(saved) || typeof saved.parolaHash !== 'string')
      throw new Error('Hash lipsă.');
    expect(getRounds(saved.parolaHash)).toBe(10);
    expect(await compare(input.parola, saved.parolaHash)).toBe(true);
    expect(saved).not.toHaveProperty('parola');
  });

  it('BR-62: validează complexitatea și limita în octeți a bcrypt', async () => {
    const pipe = createValidationPipe();
    for (const parola of ['fara-cifre', 'a1'.repeat(37), `${'🙂'.repeat(20)}Aa12`]) {
      await expect(
        pipe.transform({ ...input, parola }, { type: 'body', metatype: CreateUtilizatorDto }),
      ).rejects.toMatchObject({
        response: { statusCode: 400, errors: { parola: expect.any(String) } },
      });
    }
  });

  it('BR-64: refuză propria dezactivare sau schimbare de rol', async () => {
    jest
      .spyOn(dataSource.getRepository(Utilizator), 'findOne')
      .mockResolvedValue(account({ id: 1, rol: Rol.ADMIN }));
    for (const dto of [{ activ: false }, { rol: Rol.RECEPTIE }]) {
      await expect(service.update(1, dto, actor)).rejects.toThrow(
        'Nu vă puteți dezactiva sau schimba rolul propriului cont.',
      );
    }
  });

  it('BR-64: permite editarea datelor fără schimbarea propriului rol', async () => {
    jest
      .spyOn(dataSource.getRepository(Utilizator), 'findOne')
      .mockResolvedValue(account({ id: 1, rol: Rol.ADMIN }));
    await expect(
      service.update(1, { numeComplet: 'Nume nou', rol: Rol.ADMIN }, actor),
    ).resolves.toMatchObject({ id: 9 });
  });

  it('BR-61: păstrează contul istoric inactiv, dar refuză reactivarea cu medic inactiv', async () => {
    const user = account({ rol: Rol.MEDIC, medicId: 6, activ: false });
    jest.spyOn(dataSource.getRepository(Utilizator), 'findOne').mockResolvedValue(user);
    const findDoctor = jest
      .spyOn(dataSource.getRepository(Medic), 'findOne')
      .mockResolvedValue(doctor(false));
    await service.update(9, { numeComplet: 'Nume istoric', rol: Rol.MEDIC, medicId: 6 }, actor);
    expect(findDoctor).toHaveBeenCalledTimes(1);
    expect(findDoctor).toHaveBeenCalledWith({
      where: { id: 6 },
      lock: { mode: 'pessimistic_write' },
    });
    await expect(service.update(9, { activ: true }, actor)).rejects.toThrow(
      'Selectați un medic activ fără cont.',
    );
  });

  it('BR-61: crearea blochează medicul înainte de verificarea și scrierea contului', async () => {
    const findDoctor = jest
      .spyOn(dataSource.getRepository(Medic), 'findOne')
      .mockResolvedValue(doctor());
    const findUser = jest
      .spyOn(dataSource.getRepository(Utilizator), 'findOne')
      .mockResolvedValue(null);
    await service.create({ ...input, rol: Rol.MEDIC, medicId: 6 });
    expect(findDoctor.mock.invocationCallOrder[0]).toBeLessThan(
      findUser.mock.invocationCallOrder[0],
    );
    expect(findUser.mock.invocationCallOrder[0]).toBeLessThan(
      jest.mocked(dataSource.getRepository(Utilizator).save).mock.invocationCallOrder[0],
    );
  });

  it.each([
    [6, 3],
    [3, 6],
  ])(
    'BR-61: reasocierea %s → %s blochează ambii medici ascendent, apoi contul, fără alt lock ulterior',
    async (previousMedicId, nextMedicId) => {
      const users = dataSource.getRepository(Utilizator);
      const findUser = jest
        .spyOn(users, 'findOne')
        .mockResolvedValueOnce(account({ rol: Rol.MEDIC, medicId: previousMedicId }))
        .mockResolvedValueOnce(account({ rol: Rol.MEDIC, medicId: previousMedicId }))
        .mockResolvedValueOnce(null);
      const findDoctor = jest
        .spyOn(dataSource.getRepository(Medic), 'findOne')
        .mockResolvedValue(doctor());

      await service.update(9, { medicId: nextMedicId }, actor);

      expect(findDoctor.mock.calls).toEqual([
        [{ where: { id: 3 }, lock: { mode: 'pessimistic_write' } }],
        [{ where: { id: 6 }, lock: { mode: 'pessimistic_write' } }],
      ]);
      expect(findUser.mock.calls).toEqual([
        [{ where: { id: 9 } }],
        [{ where: { id: 9 }, lock: { mode: 'pessimistic_write' } }],
        [{ where: { medicId: nextMedicId } }],
      ]);
      expect(findUser.mock.invocationCallOrder[0]).toBeLessThan(
        findDoctor.mock.invocationCallOrder[0],
      );
      expect(findDoctor.mock.invocationCallOrder[1]).toBeLessThan(
        findUser.mock.invocationCallOrder[1],
      );
      expect(users.save).toHaveBeenCalledWith(
        expect.objectContaining({ rol: Rol.MEDIC, medicId: nextMedicId }),
      );
    },
  );

  it('BR-61: reactivarea aceluiași medic ia un singur lock de medic înainte de cont', async () => {
    const findUser = jest
      .spyOn(dataSource.getRepository(Utilizator), 'findOne')
      .mockResolvedValue(account({ rol: Rol.MEDIC, medicId: 6, activ: false }));
    const findDoctor = jest
      .spyOn(dataSource.getRepository(Medic), 'findOne')
      .mockResolvedValue(doctor());
    await service.update(9, { activ: true }, actor);
    expect(findDoctor).toHaveBeenCalledTimes(1);
    expect(findDoctor.mock.invocationCallOrder[0]).toBeLessThan(
      findUser.mock.invocationCallOrder[1],
    );
    expect(dataSource.getRepository(Utilizator).save).toHaveBeenCalledWith(
      expect.objectContaining({ activ: true, rol: Rol.MEDIC, medicId: 6 }),
    );
  });

  it.each([
    [Rol.MEDIC, 6, Rol.MEDIC, 7],
    [Rol.RECEPTIE, null, Rol.MEDIC, 7],
    [Rol.ADMIN, null, Rol.RECEPTIE, null],
    [Rol.MEDIC, 6, Rol.RECEPTIE, null],
  ])(
    'BR-61: revalidează după lock schimbarea concurentă (%s/%s → %s/%s) înainte de validare și scriere',
    async (previousRole, previousMedicId, currentRole, currentMedicId) => {
      const users = dataSource.getRepository(Utilizator);
      const findUser = jest
        .spyOn(users, 'findOne')
        .mockResolvedValueOnce(account({ rol: previousRole, medicId: previousMedicId }))
        .mockResolvedValueOnce(account({ rol: currentRole, medicId: currentMedicId }));
      const findDoctor = jest
        .spyOn(dataSource.getRepository(Medic), 'findOne')
        .mockResolvedValue(doctor());

      await expect(service.update(9, { activ: true }, actor)).rejects.toMatchObject({
        response: {
          statusCode: 409,
          message: 'Contul a fost modificat între timp. Reîncărcați datele și încercați din nou.',
        },
      });

      expect(findUser).toHaveBeenCalledTimes(2);
      expect(users.save).not.toHaveBeenCalled();
      expect(findDoctor).toHaveBeenCalledTimes(previousMedicId === null ? 0 : 1);
      for (const order of findDoctor.mock.invocationCallOrder) {
        expect(order).toBeLessThan(findUser.mock.invocationCallOrder[1]);
      }
    },
  );

  it('BR-61: după dezactivare concurentă păstrează starea contului istoric la editarea datelor', async () => {
    const users = dataSource.getRepository(Utilizator);
    jest
      .spyOn(users, 'findOne')
      .mockResolvedValueOnce(account({ rol: Rol.MEDIC, medicId: 6, activ: true }))
      .mockResolvedValueOnce(account({ rol: Rol.MEDIC, medicId: 6, activ: false }));
    jest.spyOn(dataSource.getRepository(Medic), 'findOne').mockResolvedValue(doctor(false));
    await service.update(9, { numeComplet: 'Nume istoric' }, actor);
    expect(users.save).toHaveBeenCalledWith(
      expect.objectContaining({ numeComplet: 'Nume istoric', activ: false, medicId: 6 }),
    );
  });

  it('BR-61: după dezactivare concurentă refuză reactivarea contului cu medic devenit inactiv', async () => {
    const users = dataSource.getRepository(Utilizator);
    jest
      .spyOn(users, 'findOne')
      .mockResolvedValueOnce(account({ rol: Rol.MEDIC, medicId: 6, activ: true }))
      .mockResolvedValueOnce(account({ rol: Rol.MEDIC, medicId: 6, activ: false }));
    jest.spyOn(dataSource.getRepository(Medic), 'findOne').mockResolvedValue(doctor(false));
    await expect(service.update(9, { activ: true }, actor)).rejects.toThrow(
      'Selectați un medic activ fără cont.',
    );
    expect(users.save).not.toHaveBeenCalled();
  });

  it('refuză null pentru câmpuri obligatorii și parola în PATCH', async () => {
    const pipe = createValidationPipe();
    for (const value of [
      { email: null },
      { rol: null },
      { activ: null },
      { parola: 'Parola123!' },
    ]) {
      await expect(
        pipe.transform(value, { type: 'body', metatype: UpdateUtilizatorDto }),
      ).rejects.toMatchObject({ response: { statusCode: 400 } });
    }
  });
});
