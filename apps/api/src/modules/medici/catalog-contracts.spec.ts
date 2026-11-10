import { type INestApplication, type Type } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { Test } from '@nestjs/testing';
import { Rol } from '@vetcare/shared';
import request from 'supertest';
import { createValidationPipe } from '../../common/validation';
import { RolesGuard } from '../../common/guards/roles.guard';
import type { AuthenticatedRequest } from '../../common/decorators/current-user.decorator';
import { MediciController } from './medici.controller';
import { MediciService } from './medici.service';
import { CreateMedicDto } from './dto/create-medic.dto';
import { UpdateMedicDto } from './dto/update-medic.dto';
import { QueryMediciDto } from './dto/query-medici.dto';
import { ServiciiController } from '../servicii/servicii.controller';
import { ServiciiService } from '../servicii/servicii.service';
import { CreateServiciuDto } from '../servicii/dto/create-serviciu.dto';
import { UpdateServiciuDto } from '../servicii/dto/update-serviciu.dto';
import { MedicamenteController } from '../medicamente/medicamente.controller';
import { MedicamenteService } from '../medicamente/medicamente.service';
import { CreateMedicamentDto } from '../medicamente/dto/create-medicament.dto';
import { UpdateMedicamentDto } from '../medicamente/dto/update-medicament.dto';
import { AjustareStocDto, IntrareStocDto } from '../medicamente/dto/stock.dto';
import { QueryMedicamenteDto } from '../medicamente/dto/query-medicamente.dto';
import { SpeciiController } from '../specii/specii.controller';
import { SpeciiService } from '../specii/specii.service';
import { CreateSpecieDto } from '../specii/dto/create-specie.dto';
import { UpdateSpecieDto } from '../specii/dto/update-specie.dto';

describe('Contracte DTO F3', () => {
  const pipe = createValidationPipe();
  const validate = <T>(metatype: Type<T>, value: unknown, type: 'body' | 'query' = 'body') =>
    pipe.transform(value, { type, metatype }) as Promise<T>;

  it('normalizează numele, telefonul, emailul și textele opționale conform §5.5', async () => {
    expect(
      await validate(CreateMedicDto, {
        nume: ' Popescu ',
        prenume: ' Ana ',
        specializare: '  ',
        email: ' ANA@EXEMPLU.RO ',
        telefon: '+40 712 345 678',
      }),
    ).toMatchObject({
      nume: 'Popescu',
      prenume: 'Ana',
      specializare: null,
      email: 'ana@exemplu.ro',
      telefon: '+40712345678',
    });
    expect(await validate(UpdateMedicDto, { email: ' ', telefon: ' ' })).toMatchObject({
      email: null,
      telefon: null,
    });
    expect(await validate(CreateSpecieDto, { denumire: ' Pisică ' })).toMatchObject({
      denumire: 'Pisică',
    });
  });

  it.each([
    ['nume', { nume: 'A', prenume: 'Ana' }, 'Numele trebuie să aibă între 2 și 60 de caractere.'],
    [
      'prenume',
      { nume: 'Popescu', prenume: null },
      'Numele trebuie să aibă între 2 și 60 de caractere.',
    ],
    [
      'telefon',
      { nume: 'Popescu', prenume: 'Ana', telefon: '123' },
      'Telefonul trebuie să aibă între 10 și 15 cifre.',
    ],
    [
      'email',
      { nume: 'Popescu', prenume: 'Ana', email: 'invalid' },
      'Adresa de email nu este validă.',
    ],
  ])('respinge %s invalid cu mesajul exact din brief', async (field, body, message) => {
    await expect(validate(CreateMedicDto, body)).rejects.toMatchObject({
      response: { statusCode: 400, errors: { [field]: message } },
    });
  });

  it.each([null, -1, 0.001, 100000000, '12', Number.NaN, Number.POSITIVE_INFINITY])(
    'respinge preț invalid sau overflow (%s) înainte de DB',
    async (pret) => {
      await expect(
        validate(CreateServiciuDto, {
          denumire: 'Consultație',
          categorie: 'consultatie',
          pret,
        }),
      ).rejects.toMatchObject({
        response: {
          errors: { pret: 'Prețul trebuie să fie un număr pozitiv, cu cel mult două zecimale.' },
        },
      });
      await expect(validate(UpdateMedicamentDto, { pretUnitar: pret })).rejects.toMatchObject({
        response: {
          errors: {
            pretUnitar: 'Prețul trebuie să fie un număr pozitiv, cu cel mult două zecimale.',
          },
        },
      });
    },
  );

  it.each([0, 99999999.99])('acceptă prețul la limita numeric(10,2): %s', async (pret) => {
    expect(
      await validate(CreateServiciuDto, {
        denumire: 'Consultație',
        categorie: 'consultatie',
        pret,
      }),
    ).toMatchObject({ pret });
  });

  it.each([null, 0, 14, 16, 481, 30.5, '30'])('respinge durata invalidă %s', async (durataMin) => {
    await expect(validate(UpdateServiciuDto, { durataMin })).rejects.toMatchObject({
      response: {
        errors: { durataMin: 'Durata trebuie să fie între 15 și 480 de minute, multiplu de 15.' },
      },
    });
  });

  it.each([15, 30, 480])('acceptă durata validă %s', async (durataMin) => {
    expect(await validate(UpdateServiciuDto, { durataMin })).toMatchObject({ durataMin });
  });

  it('BR-50: refuză stoc negativ, overflow și precizie peste două zecimale înainte de DB', async () => {
    for (const value of [-0.01, 100000000, 0.001, null, '1']) {
      await expect(
        validate(AjustareStocDto, { stocNou: value, motiv: 'Inventar lunar' }),
      ).rejects.toMatchObject({ response: { errors: { stocNou: expect.any(String) } } });
      await expect(validate(UpdateMedicamentDto, { stocMinim: value })).rejects.toMatchObject({
        response: { errors: { stocMinim: expect.any(String) } },
      });
      await expect(
        validate(CreateMedicamentDto, {
          denumire: 'Medicament',
          unitateMasura: 'ml',
          pretUnitar: 1,
          esteVaccin: false,
          stocCurent: value,
        }),
      ).rejects.toMatchObject({ response: { errors: { stocCurent: expect.any(String) } } });
    }
    expect(
      await validate(AjustareStocDto, { stocNou: 99999999.99, motiv: ' Inventar lunar ' }),
    ).toMatchObject({ stocNou: 99999999.99, motiv: 'Inventar lunar' });
  });

  it('BR-51: PATCH medicamente nu acceptă stocCurent, nici măcar zero', async () => {
    await expect(validate(UpdateMedicamentDto, { stocCurent: 0 })).rejects.toMatchObject({
      response: { statusCode: 400, errors: { stocCurent: 'Câmpul stocCurent nu este permis.' } },
    });
  });

  it('BR-51: intrarea necesită cantitate pozitivă, max 100000, două zecimale', async () => {
    for (const cantitate of [0, -1, 0.001, 100000.01, null, '1']) {
      await expect(validate(IntrareStocDto, { cantitate })).rejects.toMatchObject({
        response: { errors: { cantitate: expect.any(String) } },
      });
    }
    for (const cantitate of [0.01, 100000]) {
      expect(await validate(IntrareStocDto, { cantitate })).toMatchObject({ cantitate });
    }
  });

  it('BR-51: ajustarea necesită motiv trim de 5–255 caractere și permite stoc zero', async () => {
    for (const motiv of [undefined, null, '    ', 'abcd', 'x'.repeat(256)]) {
      await expect(validate(AjustareStocDto, { stocNou: 0, motiv })).rejects.toMatchObject({
        response: { errors: { motiv: 'Motivul trebuie să aibă între 5 și 255 de caractere.' } },
      });
    }
    expect(await validate(AjustareStocDto, { stocNou: 0, motiv: ' Inventar ' })).toMatchObject({
      stocNou: 0,
      motiv: 'Inventar',
    });
  });

  it('validează limitele textelor și câmpurile obligatorii, fără câmpuri noi', async () => {
    for (const [metatype, body] of [
      [UpdateMedicDto, { specializare: 'x'.repeat(101) }],
      [UpdateMedicDto, { nume: null }],
      [UpdateMedicDto, { activ: null }],
      [CreateMedicDto, { nume: 'Popescu', prenume: 'Ana', activ: false }],
      [UpdateServiciuDto, { denumire: 'ab' }],
      [UpdateServiciuDto, { denumire: 'x'.repeat(121) }],
      [UpdateServiciuDto, { categorie: 'inventata' }],
      [UpdateMedicamentDto, { forma: 'x'.repeat(41) }],
      [UpdateMedicamentDto, { unitateMasura: '' }],
      [UpdateMedicamentDto, { unitateMasura: 'x'.repeat(21) }],
      [UpdateMedicamentDto, { esteVaccin: null }],
      [CreateMedicamentDto, { denumire: 'Medicament', unitateMasura: 'ml', pretUnitar: 1 }],
      [CreateSpecieDto, { denumire: 'x' }],
      [UpdateSpecieDto, { denumire: null }],
      [UpdateSpecieDto, { denumire: 'x'.repeat(51) }],
    ] as Array<[Type<object>, object]>) {
      await expect(validate(metatype, body)).rejects.toMatchObject({
        response: { statusCode: 400, message: 'Datele trimise nu sunt valide.' },
      });
    }
    expect(await validate(UpdateMedicamentDto, { forma: '  ' })).toMatchObject({ forma: null });
  });

  it('validează paginarea și filtrele, păstrează false fără conversie Boolean eronată', async () => {
    expect(
      await validate(
        QueryMedicamenteDto,
        {
          esteVaccin: 'false',
          activ: 'toate',
          stareStoc: 'ok',
          page: '2',
          pageSize: '5',
        },
        'query',
      ),
    ).toMatchObject({
      esteVaccin: 'false',
      activ: 'toate',
      stareStoc: 'ok',
      page: 2,
      pageSize: 5,
    });
    expect(await validate(QueryMediciDto, {}, 'query')).toMatchObject({
      page: 1,
      pageSize: 20,
      activ: 'true',
    });
    for (const query of [
      { pageSize: '101' },
      { page: '0' },
      { activ: 'maybe' },
      { esteVaccin: '0' },
      { stareStoc: 'gol' },
      { order: 'DROP TABLE' },
    ]) {
      await expect(validate(QueryMedicamenteDto, query, 'query')).rejects.toMatchObject({
        response: { statusCode: 400 },
      });
    }
  });
});

describe('Rute și permisiuni F3', () => {
  let app: INestApplication;
  const makeService = () => ({
    findAll: jest.fn().mockResolvedValue([]),
    findOne: jest.fn().mockResolvedValue({ id: 1 }),
    options: jest.fn().mockResolvedValue([]),
    create: jest.fn().mockResolvedValue({ id: 1 }),
    update: jest.fn().mockResolvedValue({ id: 1 }),
    remove: jest.fn().mockResolvedValue(undefined),
    addStock: jest.fn().mockResolvedValue({ id: 1 }),
    adjustStock: jest.fn().mockResolvedValue({ id: 1 }),
  });
  const services = {
    medici: makeService(),
    servicii: makeService(),
    medicamente: makeService(),
    specii: makeService(),
  };
  let role: Rol;

  beforeAll(async () => {
    const module = await Test.createTestingModule({
      controllers: [MediciController, ServiciiController, MedicamenteController, SpeciiController],
      providers: [
        { provide: MediciService, useValue: services.medici },
        { provide: ServiciiService, useValue: services.servicii },
        { provide: MedicamenteService, useValue: services.medicamente },
        { provide: SpeciiService, useValue: services.specii },
      ],
    }).compile();
    app = module.createNestApplication();
    app.setGlobalPrefix('api');
    app.useGlobalPipes(createValidationPipe());
    app.use((req: AuthenticatedRequest, _res: unknown, next: () => void) => {
      req.user = {
        id: 11,
        email: 'actor@exemplu.ro',
        numeComplet: 'Actor Test',
        rol: role,
        medicId: null,
        medic: null,
        activ: true,
        creatLa: '2026-11-10T00:00:00Z',
      };
      next();
    });
    app.useGlobalGuards(new RolesGuard(new Reflector()));
    await app.init();
  });
  beforeEach(() => {
    role = Rol.ADMIN;
    jest.clearAllMocks();
  });
  afterAll(async () => app.close());

  it.each(Object.values(Rol))(
    'permite citirea nomenclatoarelor pentru rolul %s',
    async (actorRole) => {
      role = actorRole;
      for (const resource of ['medici', 'servicii', 'medicamente', 'specii']) {
        await request(app.getHttpServer()).get(`/api/${resource}`).expect(200);
        if (resource !== 'specii') {
          await request(app.getHttpServer()).get(`/api/${resource}/optiuni`).expect(200);
          await request(app.getHttpServer()).get(`/api/${resource}/1`).expect(200);
        }
      }
    },
  );

  it.each([Rol.RECEPTIE, Rol.MEDIC])(
    'refuză mutațiile de catalog pentru rolul %s',
    async (actorRole) => {
      role = actorRole;
      for (const resource of ['medici', 'servicii', 'medicamente', 'specii']) {
        await request(app.getHttpServer()).post(`/api/${resource}`).send({}).expect(403);
        await request(app.getHttpServer()).patch(`/api/${resource}/1`).send({}).expect(403);
      }
      await request(app.getHttpServer()).delete('/api/specii/1').expect(403);
      await request(app.getHttpServer())
        .post('/api/medicamente/1/ajustare-stoc')
        .send({ stocNou: 0, motiv: 'Inventar lunar' })
        .expect(403);
    },
  );

  it('BR-04: nu expune rute DELETE pentru medici, servicii sau medicamente', async () => {
    for (const resource of ['medici', 'servicii', 'medicamente']) {
      await request(app.getHttpServer()).delete(`/api/${resource}/1`).expect(404);
    }
  });

  it('admin poate crea, modifica și șterge specii, iar id invalid este respins', async () => {
    for (const [resource, body] of [
      ['medici', { nume: 'Popescu', prenume: 'Ana' }],
      ['servicii', { denumire: 'Consultație', categorie: 'consultatie', pret: 10 }],
      [
        'medicamente',
        { denumire: 'Medicament', unitateMasura: 'ml', pretUnitar: 1, esteVaccin: false },
      ],
      ['specii', { denumire: 'Pisică' }],
    ] as const) {
      await request(app.getHttpServer()).post(`/api/${resource}`).send(body).expect(201);
      await request(app.getHttpServer()).patch(`/api/${resource}/1`).send({}).expect(200);
      await request(app.getHttpServer()).patch(`/api/${resource}/invalid`).send({}).expect(400);
    }
    await request(app.getHttpServer()).delete('/api/specii/1').expect(204);
  });

  it('BR-51: admin și recepția pot introduce stoc; medicul nu poate', async () => {
    for (const actorRole of [Rol.ADMIN, Rol.RECEPTIE, Rol.MEDIC]) {
      role = actorRole;
      await request(app.getHttpServer())
        .post('/api/medicamente/1/intrare-stoc')
        .send({ cantitate: 0.01 })
        .expect(actorRole === Rol.MEDIC ? 403 : 200);
    }
    expect(services.medicamente.addStock).toHaveBeenCalledTimes(2);
    expect(services.medicamente.addStock).toHaveBeenCalledWith(
      1,
      expect.objectContaining({ cantitate: 0.01 }),
    );
  });

  it('BR-51: ajustarea admin primește id-ul actorului autentificat și motivul normalizat', async () => {
    await request(app.getHttpServer())
      .post('/api/medicamente/1/ajustare-stoc')
      .send({ stocNou: 0, motiv: ' Inventar lunar ' })
      .expect(200);
    expect(services.medicamente.adjustStock).toHaveBeenCalledWith(
      1,
      expect.objectContaining({ stocNou: 0, motiv: 'Inventar lunar' }),
      11,
    );
    await request(app.getHttpServer())
      .patch('/api/medicamente/1')
      .send({ stocCurent: 0 })
      .expect(400);
    expect(services.medicamente.update).not.toHaveBeenCalled();
  });
});
