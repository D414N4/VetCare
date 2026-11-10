import { Sex } from '@vetcare/shared';
import type { ObjectLiteral, Repository, SelectQueryBuilder } from 'typeorm';
import { Animal } from '../animal.entity';
import { Proprietar } from '../../proprietari/proprietar.entity';
import { Specie } from '../../specii/specie.entity';

export function ownerFixture(overrides: Partial<Proprietar> = {}): Proprietar {
  return Object.assign(
    new Proprietar(),
    {
      id: 8,
      nume: 'Popescu',
      prenume: 'Ion',
      telefon: '0722123456',
      email: null,
      adresa: null,
      observatii: null,
      activ: true,
      creatLa: new Date('2026-01-01T10:00:00Z'),
    },
    overrides,
  );
}

export function animalFixture(overrides: Partial<Animal> = {}): Animal {
  return Object.assign(
    new Animal(),
    {
      id: 12,
      proprietarId: 8,
      specieId: 1,
      nume: 'Rex',
      rasa: null,
      sex: Sex.M,
      dataNasterii: '2020-02-29',
      culoare: null,
      microcip: null,
      sterilizat: false,
      activ: true,
      observatii: null,
      creatLa: new Date('2026-01-02T10:00:00Z'),
      proprietar: ownerFixture(),
      specie: Object.assign(new Specie(), { id: 1, denumire: 'Câine' }),
    },
    overrides,
  );
}

export function mockBuilder<T extends ObjectLiteral>(
  repository: Repository<T>,
  alias: string,
  items: T[] = [],
) {
  const builder = {
    alias,
    select: jest.fn().mockReturnThis(),
    addSelect: jest.fn().mockReturnThis(),
    innerJoinAndSelect: jest.fn().mockReturnThis(),
    where: jest.fn().mockReturnThis(),
    andWhere: jest.fn().mockReturnThis(),
    orderBy: jest.fn().mockReturnThis(),
    addOrderBy: jest.fn().mockReturnThis(),
    skip: jest.fn().mockReturnThis(),
    take: jest.fn().mockReturnThis(),
    getCount: jest.fn().mockResolvedValue(items.length),
    getMany: jest.fn().mockResolvedValue(items),
    getManyAndCount: jest.fn().mockResolvedValue([items, items.length]),
    getRawMany: jest.fn().mockResolvedValue([]),
  };
  jest
    .spyOn(repository, 'createQueryBuilder')
    .mockReturnValue(builder as unknown as SelectQueryBuilder<T>);
  return builder;
}
