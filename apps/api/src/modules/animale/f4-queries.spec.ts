import { DataSource } from 'typeorm';
import { typeormOptions } from '../../database/typeorm.config';
import { Proprietar } from '../proprietari/proprietar.entity';
import { ProprietariService } from '../proprietari/proprietari.service';
import { QueryProprietariDto } from '../proprietari/dto/query-proprietari.dto';
import { Animal } from './animal.entity';
import { AnimaleService } from './animale.service';
import { QueryAnimaleDto } from './dto/query-animale.dto';

class MetadataDataSource extends DataSource {
  async prepareMetadata(): Promise<void> {
    await this.buildMetadatas();
  }
}

describe('SQL F4 fără conexiune la DB', () => {
  let dataSource: MetadataDataSource;

  beforeAll(async () => {
    dataSource = new MetadataDataSource(typeormOptions());
    await dataSource.prepareMetadata();
  });
  afterEach(() => jest.restoreAllMocks());

  it('BR-01 / BR-06: numărarea tuturor animalelor și search-ul EXISTS nu multiplică proprietarii', async () => {
    const repository = dataSource.getRepository(Proprietar);
    const builder = repository.createQueryBuilder('p');
    jest.spyOn(repository, 'createQueryBuilder').mockReturnValue(builder);
    jest.spyOn(builder, 'getCount').mockResolvedValue(31);
    jest.spyOn(builder, 'getRawMany').mockResolvedValue([]);
    await new ProprietariService(repository, dataSource).findAll(
      Object.assign(new QueryProprietariDto(), {
        search: 'Pop 0722 123 Rex',
        sort: 'nrAnimale',
        order: 'desc',
        page: 2,
        pageSize: 5,
      }),
    );
    const [sql, parameters] = builder.getQueryAndParameters();
    expect(sql).toContain(
      '(SELECT COUNT(*) FROM "animale" "a" WHERE "a"."proprietar_id" = "p"."id") AS "nrAnimale"',
    );
    expect(sql).not.toContain('JOIN');
    expect(sql).toContain('EXISTS (SELECT 1 FROM animale sa WHERE sa.proprietar_id = "p"."id"');
    expect(sql).toContain('unaccent(lower("p"."telefon"))');
    expect(sql).toContain('ORDER BY "nrAnimale" DESC, "p"."id" ASC LIMIT 5 OFFSET 5');
    expect(sql).not.toContain('"a"."activ"');
    expect(parameters).toEqual([true, '%Pop%', '%0722%', '%123%', '%Rex%']);
  });

  it.each(['specie', 'proprietar', 'dataNasterii', 'creatLa'])(
    'BR-06: sortarea animalelor %s referă aliasuri/coloane selectate pentru paginarea TypeORM',
    async (sort) => {
      const repository = dataSource.getRepository(Animal);
      const builder = repository.createQueryBuilder('a');
      jest.spyOn(repository, 'createQueryBuilder').mockReturnValue(builder);
      jest.spyOn(builder, 'getManyAndCount').mockResolvedValue([[], 0]);
      await new AnimaleService(repository, dataSource).findAll(
        Object.assign(new QueryAnimaleDto(), {
          sort,
          search: 'Rex Pop',
          specieId: 1,
          proprietarId: 8,
        }),
      );
      const [sql, parameters] = builder.getQueryAndParameters();
      expect(sql).toContain('INNER JOIN "proprietari" "p"');
      expect(sql).toContain('INNER JOIN "specii" "s"');
      expect(sql).toContain('"a"."proprietar_id" =');
      expect(sql).toContain('"a"."specie_id" =');
      expect(sql).not.toContain('"p"."activ" =');
      expect(parameters).toEqual([true, 1, 8, '%Rex%', '%Pop%']);
    },
  );
});
