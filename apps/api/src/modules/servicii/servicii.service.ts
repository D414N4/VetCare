import { ConflictException, Injectable, NotFoundException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import type { Paginated, ServiciuDto } from '@vetcare/shared';
import { applyActiveFilter, applySearch, applySort, paginate } from '../../common/pagination';
import { Serviciu } from './serviciu.entity';
import { CreateServiciuDto } from './dto/create-serviciu.dto';
import { UpdateServiciuDto } from './dto/update-serviciu.dto';
import { QueryServiciiDto } from './dto/query-servicii.dto';

@Injectable()
export class ServiciiService {
  constructor(@InjectRepository(Serviciu) private readonly repository: Repository<Serviciu>) {}

  private toDto(serviciu: Serviciu): ServiciuDto {
    return {
      id: serviciu.id,
      denumire: serviciu.denumire,
      categorie: serviciu.categorie,
      pret: serviciu.pret,
      durataMin: serviciu.durataMin,
      activ: serviciu.activ,
    };
  }

  async findAll(query: QueryServiciiDto): Promise<Paginated<ServiciuDto>> {
    const builder = this.repository.createQueryBuilder('s');
    applyActiveFilter(builder, query, 's.activ');
    applySearch(builder, query.search, ['s.denumire']);
    if (query.categorie) builder.andWhere('s.categorie = :category', { category: query.categorie });
    applySort(
      builder,
      query,
      { denumire: 's.denumire', categorie: 's.categorie', pret: 's.pret' },
      'denumire',
    );
    const result = await paginate(builder, query);
    return { ...result, items: result.items.map((serviciu) => this.toDto(serviciu)) };
  }

  async options() {
    const items = await this.repository.find({
      where: { activ: true },
      order: { categorie: 'ASC', denumire: 'ASC', id: 'ASC' },
    });
    return items.map(({ id, denumire, categorie, pret }) => ({
      id,
      eticheta: denumire,
      categorie,
      pret,
    }));
  }

  async findOne(id: number): Promise<ServiciuDto> {
    const serviciu = await this.repository.findOneBy({ id });
    if (!serviciu) throw new NotFoundException('Serviciul nu a fost găsit.');
    return this.toDto(serviciu);
  }

  private async checkName(denumire: string, id?: number): Promise<void> {
    const existing = await this.repository.findOneBy({ denumire });
    if (existing && existing.id !== id)
      throw new ConflictException('Există deja o înregistrare cu această denumire.');
  }

  async create(dto: CreateServiciuDto): Promise<ServiciuDto> {
    await this.checkName(dto.denumire);
    return this.toDto(
      await this.repository.save(
        this.repository.create({ ...dto, durataMin: dto.durataMin ?? 30, activ: true }),
      ),
    );
  }

  async update(id: number, dto: UpdateServiciuDto): Promise<ServiciuDto> {
    const serviciu = await this.repository.findOneBy({ id });
    if (!serviciu) throw new NotFoundException('Serviciul nu a fost găsit.');
    if (dto.denumire !== undefined) await this.checkName(dto.denumire, id);
    return this.toDto(await this.repository.save(Object.assign(serviciu, dto)));
  }
}
