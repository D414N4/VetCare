import { ConflictException, Injectable, NotFoundException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { DataSource, Repository } from 'typeorm';
import type { SpecieDto } from '@vetcare/shared';
import { toNumber } from '../../common/numeric';
import { Specie } from './specie.entity';
import { Animal } from '../animale/animal.entity';
import { CreateSpecieDto } from './dto/create-specie.dto';
import { UpdateSpecieDto } from './dto/update-specie.dto';

@Injectable()
export class SpeciiService {
  constructor(
    @InjectRepository(Specie) private readonly repository: Repository<Specie>,
    private readonly dataSource: DataSource,
  ) {}

  async findAll(): Promise<SpecieDto[]> {
    const rows = await this.repository
      .createQueryBuilder('s')
      .select('s.id', 'id')
      .addSelect('s.denumire', 'denumire')
      .addSelect(
        (query) => query.select('COUNT(*)').from(Animal, 'a').where('a.specieId = s.id'),
        'nrAnimale',
      )
      .orderBy('s.denumire', 'ASC')
      .addOrderBy('s.id', 'ASC')
      .getRawMany<{ id: number; denumire: string; nrAnimale: string }>();
    return rows.map((row) => ({ ...row, nrAnimale: toNumber(row.nrAnimale) }));
  }

  private async checkName(denumire: string, id?: number): Promise<void> {
    const existing = await this.repository.findOneBy({ denumire });
    if (existing && existing.id !== id)
      throw new ConflictException('Există deja o înregistrare cu această denumire.');
  }

  async create(dto: CreateSpecieDto): Promise<SpecieDto> {
    await this.checkName(dto.denumire);
    const specie = await this.repository.save(this.repository.create(dto));
    return { id: specie.id, denumire: specie.denumire, nrAnimale: 0 };
  }

  async update(id: number, dto: UpdateSpecieDto): Promise<SpecieDto> {
    const specie = await this.repository.findOneBy({ id });
    if (!specie) throw new NotFoundException('Specia nu a fost găsită.');
    if (dto.denumire !== undefined) await this.checkName(dto.denumire, id);
    const saved = await this.repository.save(Object.assign(specie, dto));
    const nrAnimale = await this.dataSource.getRepository(Animal).countBy({ specieId: id });
    return { id: saved.id, denumire: saved.denumire, nrAnimale };
  }

  async remove(id: number): Promise<void> {
    await this.dataSource.transaction(async (manager) => {
      const repository = manager.getRepository(Specie);
      const specie = await repository.findOne({
        where: { id },
        lock: { mode: 'pessimistic_write' },
      });
      if (!specie) throw new NotFoundException('Specia nu a fost găsită.');
      if (await manager.getRepository(Animal).existsBy({ specieId: id }))
        throw new ConflictException(
          'Înregistrarea este folosită în alte evidențe și nu poate fi ștearsă. O puteți dezactiva.',
        );
      await repository.delete(id);
    });
  }
}
