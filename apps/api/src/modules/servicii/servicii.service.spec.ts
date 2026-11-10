import { ConflictException, NotFoundException } from '@nestjs/common';
import { DataSource, type SelectQueryBuilder } from 'typeorm';
import { CategorieServiciu } from '@vetcare/shared';
import { ServiciiService } from './servicii.service';
import { Serviciu } from './serviciu.entity';
import { QueryServiciiDto } from './dto/query-servicii.dto';

describe('ServiciiService', () => {
  const item = () =>
    Object.assign(new Serviciu(), {
      id: 2,
      denumire: 'Consultație',
      categorie: CategorieServiciu.CONSULTATIE,
      pret: 100,
      durataMin: 30,
      activ: true,
    });
  const repository = new DataSource({ type: 'postgres' }).getRepository(Serviciu);
  const service = new ServiciiService(repository);

  beforeEach(() => {
    jest
      .spyOn(repository, 'findOneBy')
      .mockImplementation(async (where) => ('id' in where ? item() : null));
    jest
      .spyOn(repository, 'create')
      .mockImplementation((dto) => Object.assign(new Serviciu(), dto));
    jest.spyOn(repository, 'save').mockResolvedValue(item());
  });
  afterEach(() => jest.restoreAllMocks());

  it('creează cu durata implicită și câmpurile exacte ale contractului', async () => {
    const input = { denumire: 'Consultație', categorie: CategorieServiciu.CONSULTATIE, pret: 100 };
    expect(await service.create(input)).toEqual(item());
    expect(repository.save).toHaveBeenCalledWith(
      expect.objectContaining({
        ...input,
        durataMin: 30,
        activ: true,
      }),
    );
    expect(await service.findOne(2)).toEqual(item());
  });

  it('BR-04: dezactivează doar catalogul fără a modifica servicii prestate sau facturi istorice', async () => {
    await service.update(2, { activ: false, pret: 120 });
    expect(repository.save).toHaveBeenCalledWith(
      expect.objectContaining({ id: 2, activ: false, pret: 120 }),
    );
  });

  it('verifică unicitatea denumirii înaintea creării și editării', async () => {
    jest.spyOn(repository, 'findOneBy').mockResolvedValue(item());
    await expect(
      service.create({
        denumire: 'Consultație',
        categorie: CategorieServiciu.CONSULTATIE,
        pret: 100,
      }),
    ).rejects.toThrow(new ConflictException('Există deja o înregistrare cu această denumire.'));
    jest
      .spyOn(repository, 'findOneBy')
      .mockResolvedValueOnce(item())
      .mockResolvedValueOnce(Object.assign(item(), { id: 3 }));
    await expect(service.update(2, { denumire: 'Consultație' })).rejects.toThrow(ConflictException);
    expect(repository.save).not.toHaveBeenCalled();
  });

  it('returnează 404 la citire și editare pentru id inexistent', async () => {
    jest.spyOn(repository, 'findOneBy').mockResolvedValue(null);
    await expect(service.findOne(99)).rejects.toThrow(NotFoundException);
    await expect(service.update(99, { activ: false })).rejects.toThrow(NotFoundException);
  });

  it('BR-06: opțiunile conțin numai activele, ordonate după categorie și denumire', async () => {
    jest.spyOn(repository, 'find').mockResolvedValue([item()]);
    expect(await service.options()).toEqual([
      {
        id: 2,
        eticheta: 'Consultație',
        categorie: CategorieServiciu.CONSULTATIE,
        pret: 100,
      },
    ]);
    expect(repository.find).toHaveBeenCalledWith({
      where: { activ: true },
      order: { categorie: 'ASC', denumire: 'ASC', id: 'ASC' },
    });
  });

  it('aplică filtrele, căutarea fără diacritice, sortarea și paginarea', async () => {
    const builder = {
      alias: 's',
      andWhere: jest.fn().mockReturnThis(),
      orderBy: jest.fn().mockReturnThis(),
      addOrderBy: jest.fn().mockReturnThis(),
      skip: jest.fn().mockReturnThis(),
      take: jest.fn().mockReturnThis(),
      getManyAndCount: jest.fn().mockResolvedValue([[item()], 9]),
    };
    jest
      .spyOn(repository, 'createQueryBuilder')
      .mockReturnValue(builder as unknown as SelectQueryBuilder<Serviciu>);
    const query = Object.assign(new QueryServiciiDto(), {
      categorie: CategorieServiciu.CONSULTATIE,
      search: 'consultatie',
      sort: 'pret',
      order: 'desc',
      page: 2,
      pageSize: 3,
      activ: 'false',
    });
    expect(await service.findAll(query)).toMatchObject({
      total: 9,
      page: 2,
      pageSize: 3,
      items: [item()],
    });
    expect(builder.andWhere).toHaveBeenCalledWith('s.activ = :active', { active: false });
    expect(builder.andWhere).toHaveBeenCalledWith('s.categorie = :category', {
      category: 'consultatie',
    });
    expect(builder.andWhere).toHaveBeenCalledWith(
      expect.stringContaining('unaccent(lower(s.denumire))'),
      { search0: '%consultatie%' },
    );
    expect(builder.orderBy).toHaveBeenCalledWith('s.pret', 'DESC');
    expect(builder.skip).toHaveBeenCalledWith(3);
    expect(builder.take).toHaveBeenCalledWith(3);
    await expect(service.findAll(Object.assign(query, { sort: 'durataMin' }))).rejects.toThrow(
      'Datele trimise nu sunt valide.',
    );
  });
});
