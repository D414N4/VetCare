import { ConflictException, NotFoundException } from '@nestjs/common';
import { DataSource, type SelectQueryBuilder } from 'typeorm';
import { mockTransactions } from '../../../test/transaction-mock';
import { SpeciiService } from './specii.service';
import { Specie } from './specie.entity';
import { Animal } from '../animale/animal.entity';

describe('SpeciiService', () => {
  let dataSource: DataSource;
  let service: SpeciiService;
  const species = () => Object.assign(new Specie(), { id: 4, denumire: 'Pisică' });

  beforeEach(() => {
    dataSource = new DataSource({ type: 'postgres' });
    mockTransactions(dataSource);
    const repository = dataSource.getRepository(Specie);
    jest.spyOn(repository, 'findOne').mockResolvedValue(species());
    jest
      .spyOn(repository, 'findOneBy')
      .mockImplementation(async (where) => ('id' in where ? species() : null));
    jest.spyOn(repository, 'create').mockImplementation((dto) => Object.assign(new Specie(), dto));
    jest.spyOn(repository, 'save').mockResolvedValue(species());
    jest.spyOn(repository, 'delete').mockResolvedValue({ affected: 1, raw: [] });
    jest.spyOn(dataSource.getRepository(Animal), 'existsBy').mockResolvedValue(false);
    jest.spyOn(dataSource.getRepository(Animal), 'countBy').mockResolvedValue(7);
    service = new SpeciiService(repository, dataSource);
  });
  afterEach(() => jest.restoreAllMocks());

  it('creează și editează specii cu nrAnimale numeric în răspuns', async () => {
    expect(await service.create({ denumire: 'Pisică' })).toEqual({
      id: 4,
      denumire: 'Pisică',
      nrAnimale: 0,
    });
    expect(await service.update(4, { denumire: 'Pisică' })).toEqual({
      id: 4,
      denumire: 'Pisică',
      nrAnimale: 7,
    });
    expect(dataSource.getRepository(Animal).countBy).toHaveBeenCalledWith({ specieId: 4 });
  });

  it('refuză denumirile duplicate înaintea creării și editării', async () => {
    const repository = dataSource.getRepository(Specie);
    jest.spyOn(repository, 'findOneBy').mockResolvedValue(species());
    await expect(service.create({ denumire: 'Pisică' })).rejects.toThrow(
      new ConflictException('Există deja o înregistrare cu această denumire.'),
    );
    jest
      .spyOn(repository, 'findOneBy')
      .mockResolvedValueOnce(species())
      .mockResolvedValueOnce(Object.assign(species(), { id: 6 }));
    await expect(service.update(4, { denumire: 'Pisică' })).rejects.toThrow(ConflictException);
    expect(repository.save).not.toHaveBeenCalled();
  });

  it('BR-07: refuză ștergerea dacă există animale, inclusiv inactive', async () => {
    jest.spyOn(dataSource.getRepository(Animal), 'existsBy').mockResolvedValue(true);
    await expect(service.remove(4)).rejects.toThrow(ConflictException);
    expect(dataSource.getRepository(Animal).existsBy).toHaveBeenCalledWith({ specieId: 4 });
    expect(dataSource.getRepository(Specie).delete).not.toHaveBeenCalled();
    expect(dataSource.getRepository(Specie).findOne).toHaveBeenCalledWith({
      where: { id: 4 },
      lock: { mode: 'pessimistic_write' },
    });
  });

  it('BR-07: permite ștergerea fără animale în tranzacție cu lock împotriva inserărilor concurente', async () => {
    await service.remove(4);
    expect(dataSource.transaction).toHaveBeenCalledTimes(1);
    expect(dataSource.getRepository(Specie).delete).toHaveBeenCalledWith(4);
  });

  it('returnează 404 pentru id inexistent la editare și ștergere', async () => {
    jest.spyOn(dataSource.getRepository(Specie), 'findOneBy').mockResolvedValue(null);
    jest.spyOn(dataSource.getRepository(Specie), 'findOne').mockResolvedValue(null);
    await expect(service.update(99, { denumire: 'Pisică' })).rejects.toThrow(NotFoundException);
    await expect(service.remove(99)).rejects.toThrow(NotFoundException);
  });

  it('listează nepaginat, sortat, și numără toate animalele fără filtru activ', async () => {
    const builder = {
      select: jest.fn().mockReturnThis(),
      addSelect: jest.fn().mockReturnThis(),
      orderBy: jest.fn().mockReturnThis(),
      addOrderBy: jest.fn().mockReturnThis(),
      getRawMany: jest.fn().mockResolvedValue([
        { id: 4, denumire: 'Pisică', nrAnimale: '12' },
        { id: 5, denumire: 'Țestoasă', nrAnimale: '0' },
      ]),
    };
    jest
      .spyOn(dataSource.getRepository(Specie), 'createQueryBuilder')
      .mockReturnValue(builder as unknown as SelectQueryBuilder<Specie>);
    expect(await service.findAll()).toEqual([
      { id: 4, denumire: 'Pisică', nrAnimale: 12 },
      { id: 5, denumire: 'Țestoasă', nrAnimale: 0 },
    ]);
    expect(builder.orderBy).toHaveBeenCalledWith('s.denumire', 'ASC');
    const selectCount = builder.addSelect.mock.calls[1][0] as (query: unknown) => unknown;
    const subquery = {
      select: jest.fn().mockReturnThis(),
      from: jest.fn().mockReturnThis(),
      where: jest.fn().mockReturnThis(),
    };
    selectCount(subquery);
    expect(subquery.select).toHaveBeenCalledWith('COUNT(*)');
    expect(subquery.from).toHaveBeenCalledWith(Animal, 'a');
    expect(subquery.where).toHaveBeenCalledTimes(1);
    expect(subquery.where).toHaveBeenCalledWith('a.specieId = s.id');
  });
});
