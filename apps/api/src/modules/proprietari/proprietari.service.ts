import { ConflictException, Injectable, NotFoundException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { DataSource, MoreThan, Repository, type SelectQueryBuilder } from 'typeorm';
import {
  StatusProgramare,
  type Paginated,
  type ProprietarDetaliuDto,
  type ProprietarDto,
} from '@vetcare/shared';
import { Proprietar } from './proprietar.entity';
import { Animal } from '../animale/animal.entity';
import { toAnimalDto } from '../animale/animal.mapper';
import { Programare } from '../programari/programare.entity';
import { CreateProprietarDto } from './dto/create-proprietar.dto';
import { UpdateProprietarDto } from './dto/update-proprietar.dto';
import { QueryOptiuniProprietariDto, QueryProprietariDto } from './dto/query-proprietari.dto';
import { applyActiveFilter, applySort } from '../../common/pagination';
import { toNumber } from '../../common/numeric';
import { clinicTime } from '../../common/time';

type ProprietarRow = Omit<ProprietarDto, 'creatLa' | 'nrAnimale'> & {
  creatLa: Date;
  nrAnimale: string;
};

@Injectable()
export class ProprietariService {
  constructor(
    @InjectRepository(Proprietar) private readonly repository: Repository<Proprietar>,
    private readonly dataSource: DataSource,
  ) {}

  private toDto(owner: Proprietar, nrAnimale: number): ProprietarDto {
    return {
      id: owner.id,
      nume: owner.nume,
      prenume: owner.prenume,
      telefon: owner.telefon,
      email: owner.email,
      adresa: owner.adresa,
      observatii: owner.observatii,
      activ: owner.activ,
      creatLa: owner.creatLa.toISOString(),
      nrAnimale,
    };
  }

  private applySearch(builder: SelectQueryBuilder<Proprietar>, search: string): void {
    search
      .trim()
      .split(/\s+/)
      .filter(Boolean)
      .forEach((term, index) => {
        const parameter = `search${index}`;
        const matches = (field: string) =>
          `unaccent(lower(${field})) LIKE unaccent(lower(:${parameter}))`;
        // EXISTS keeps owner counts and pagination independent of matching animal rows.
        builder.andWhere(
          `(${['p.nume', 'p.prenume', 'p.telefon', 'p.email'].map(matches).join(' OR ')}
          OR EXISTS (SELECT 1 FROM animale sa WHERE sa.proprietar_id = p.id AND ${matches('sa.nume')}))`,
          { [parameter]: `%${term}%` },
        );
      });
  }

  async findAll(query: QueryProprietariDto): Promise<Paginated<ProprietarDto>> {
    const builder = this.repository.createQueryBuilder('p').select('p.id', 'id');
    for (const field of [
      'nume',
      'prenume',
      'telefon',
      'email',
      'adresa',
      'observatii',
      'activ',
      'creatLa',
    ]) {
      builder.addSelect(`p.${field}`, field);
    }
    builder.addSelect(
      (subquery) => subquery.select('COUNT(*)').from(Animal, 'a').where('a.proprietarId = p.id'),
      'nrAnimale',
    );
    applyActiveFilter(builder, query, 'p.activ');
    if (query.search) this.applySearch(builder, query.search);
    applySort(
      builder,
      query,
      { nume: 'p.nume', creatLa: 'p.creatLa', nrAnimale: '"nrAnimale"' },
      'nume',
    );
    if (!query.sort || query.sort === 'nume') {
      const order = query.order === 'desc' ? 'DESC' : 'ASC';
      builder.orderBy('p.nume', order).addOrderBy('p.prenume', order).addOrderBy('p.id', 'ASC');
    }
    const total = await builder.getCount();
    const rows = await builder
      .skip((query.page - 1) * query.pageSize)
      .take(query.pageSize)
      .getRawMany<ProprietarRow>();
    return {
      items: rows.map((row) => ({
        ...row,
        creatLa: row.creatLa.toISOString(),
        nrAnimale: toNumber(row.nrAnimale),
      })),
      total,
      page: query.page,
      pageSize: query.pageSize,
    };
  }

  async findOne(id: number): Promise<ProprietarDetaliuDto> {
    const owner = await this.repository.findOneBy({ id });
    if (!owner) throw new NotFoundException('Proprietarul nu a fost găsit.');
    const animals = await this.dataSource.getRepository(Animal).find({
      where: { proprietarId: id },
      relations: { specie: true, proprietar: true },
      order: { nume: 'ASC', id: 'ASC' },
    });
    return { ...this.toDto(owner, animals.length), animale: animals.map(toAnimalDto) };
  }

  async options(query: QueryOptiuniProprietariDto) {
    const builder = this.repository.createQueryBuilder('p').where('p.activ = true');
    this.applySearch(builder, query.search);
    const owners = await builder
      .orderBy('p.nume', 'ASC')
      .addOrderBy('p.prenume', 'ASC')
      .addOrderBy('p.id', 'ASC')
      .take(20)
      .getMany();
    return owners.map((owner) => ({
      id: owner.id,
      eticheta: `${owner.nume} ${owner.prenume} — ${owner.telefon}`,
    }));
  }

  async create(dto: CreateProprietarDto): Promise<ProprietarDto> {
    const owner = await this.repository.save(
      this.repository.create({
        ...dto,
        email: dto.email ?? null,
        adresa: dto.adresa ?? null,
        observatii: dto.observatii ?? null,
        activ: true,
      }),
    );
    return this.toDto(owner, 0);
  }

  update(id: number, dto: UpdateProprietarDto): Promise<ProprietarDto> {
    return this.dataSource.transaction(async (manager) => {
      const repository = manager.getRepository(Proprietar);
      const owner = await repository.findOne({
        where: { id },
        lock: { mode: 'pessimistic_write' },
      });
      if (!owner) throw new NotFoundException('Proprietarul nu a fost găsit.');
      if (
        dto.activ === false &&
        (await manager.getRepository(Programare).existsBy({
          animal: { proprietarId: id },
          status: StatusProgramare.PROGRAMATA,
          dataOra: MoreThan(clinicTime().toDate()),
        }))
      ) {
        throw new ConflictException(
          'Există programări viitoare. Anulați-le înainte de dezactivare.',
        );
      }
      const saved = await repository.save(Object.assign(owner, dto));
      const nrAnimale = await manager.getRepository(Animal).countBy({ proprietarId: id });
      return this.toDto(saved, nrAnimale);
    });
  }

  async remove(id: number): Promise<void> {
    await this.dataSource.transaction(async (manager) => {
      const repository = manager.getRepository(Proprietar);
      const owner = await repository.findOne({
        where: { id },
        lock: { mode: 'pessimistic_write' },
      });
      if (!owner) throw new NotFoundException('Proprietarul nu a fost găsit.');
      if (await manager.getRepository(Animal).existsBy({ proprietarId: id })) {
        throw new ConflictException(
          'Înregistrarea este folosită în alte evidențe și nu poate fi ștearsă. O puteți dezactiva.',
        );
      }
      await repository.delete(id);
    });
  }
}
