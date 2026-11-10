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
    expect(findDoctor).not.toHaveBeenCalled();
    await expect(service.update(9, { activ: true }, actor)).rejects.toThrow(
      'Selectați un medic activ fără cont.',
    );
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
