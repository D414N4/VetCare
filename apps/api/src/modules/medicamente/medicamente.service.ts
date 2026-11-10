import { ConflictException, Injectable, Logger, NotFoundException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { DataSource, EntityManager, Repository } from 'typeorm';
import { StareStoc, type MedicamentDto, type Paginated } from '@vetcare/shared';
import { applyActiveFilter, applySearch, applySort, paginate } from '../../common/pagination';
import { validationError } from '../../common/validation';
import { Medicament } from './medicament.entity';
import { CreateMedicamentDto } from './dto/create-medicament.dto';
import { UpdateMedicamentDto } from './dto/update-medicament.dto';
import { QueryMedicamenteDto, QueryOptiuniMedicamenteDto } from './dto/query-medicamente.dto';
import { AjustareStocDto, IntrareStocDto } from './dto/stock.dto';

const STOCK_STATE_SQL = `CASE WHEN m.stocCurent < m.stocMinim THEN 'critic'
  WHEN m.stocCurent < m.stocMinim * 1.5 THEN 'atentie' ELSE 'ok' END`;

@Injectable()
export class MedicamenteService {
  private readonly logger = new Logger(MedicamenteService.name);

  constructor(
    @InjectRepository(Medicament) private readonly repository: Repository<Medicament>,
    private readonly dataSource: DataSource,
  ) {}

  private toDto(medicament: Medicament): MedicamentDto {
    // Integer hundredths preserve SQL numeric thresholds (including 0.21 / 0.14).
    const stock = Math.round(medicament.stocCurent * 100);
    const minimum = Math.round(medicament.stocMinim * 100);
    const stareStoc =
      stock < minimum
        ? StareStoc.CRITIC
        : stock * 2 < minimum * 3
          ? StareStoc.ATENTIE
          : StareStoc.OK;
    return {
      id: medicament.id,
      denumire: medicament.denumire,
      forma: medicament.forma,
      unitateMasura: medicament.unitateMasura,
      pretUnitar: medicament.pretUnitar,
      stocCurent: medicament.stocCurent,
      stocMinim: medicament.stocMinim,
      esteVaccin: medicament.esteVaccin,
      activ: medicament.activ,
      stareStoc,
    };
  }

  async findAll(query: QueryMedicamenteDto): Promise<Paginated<MedicamentDto>> {
    const builder = this.repository.createQueryBuilder('m');
    applyActiveFilter(builder, query, 'm.activ');
    applySearch(builder, query.search, ['m.denumire']);
    if (query.esteVaccin !== undefined)
      builder.andWhere('m.esteVaccin = :vaccine', { vaccine: query.esteVaccin === 'true' });
    if (query.stareStoc)
      builder.andWhere(`(${STOCK_STATE_SQL}) = :stockState`, { stockState: query.stareStoc });
    applySort(
      builder,
      query,
      { denumire: 'm.denumire', stocCurent: 'm.stocCurent', pretUnitar: 'm.pretUnitar' },
      'denumire',
    );
    const result = await paginate(builder, query);
    return { ...result, items: result.items.map((medicament) => this.toDto(medicament)) };
  }

  async options(query: QueryOptiuniMedicamenteDto) {
    const items = await this.repository.find({
      where: {
        activ: true,
        ...(query.esteVaccin !== undefined ? { esteVaccin: query.esteVaccin === 'true' } : {}),
      },
      order: { denumire: 'ASC', id: 'ASC' },
    });
    return items.map(({ id, denumire, unitateMasura, pretUnitar, stocCurent, esteVaccin }) => ({
      id,
      eticheta: denumire,
      unitateMasura,
      pretUnitar,
      stocCurent,
      esteVaccin,
    }));
  }

  async findOne(id: number): Promise<MedicamentDto> {
    const medicament = await this.repository.findOneBy({ id });
    if (!medicament) throw new NotFoundException('Medicamentul nu a fost găsit.');
    return this.toDto(medicament);
  }

  private async checkName(repository: Repository<Medicament>, denumire: string, id?: number) {
    const existing = await repository.findOneBy({ denumire });
    if (existing && existing.id !== id)
      throw new ConflictException('Există deja o înregistrare cu această denumire.');
  }

  create(dto: CreateMedicamentDto): Promise<MedicamentDto> {
    return this.dataSource.transaction(async (manager) => {
      const repository = manager.getRepository(Medicament);
      await this.checkName(repository, dto.denumire);
      const medicament = await repository.save(
        repository.create({
          ...dto,
          forma: dto.forma ?? null,
          stocCurent: dto.stocCurent ?? 0,
          stocMinim: dto.stocMinim ?? 0,
          activ: true,
        }),
      );
      return this.toDto(medicament);
    });
  }

  private async lock(manager: EntityManager, id: number): Promise<Medicament> {
    const medicament = await manager.getRepository(Medicament).findOne({
      where: { id },
      lock: { mode: 'pessimistic_write' },
    });
    if (!medicament) throw new NotFoundException('Medicamentul nu a fost găsit.');
    return medicament;
  }

  update(id: number, dto: UpdateMedicamentDto): Promise<MedicamentDto> {
    return this.dataSource.transaction(async (manager) => {
      const medicament = await this.lock(manager, id);
      const repository = manager.getRepository(Medicament);
      if (dto.denumire !== undefined) await this.checkName(repository, dto.denumire, id);
      return this.toDto(await repository.save(Object.assign(medicament, dto)));
    });
  }

  addStock(id: number, dto: IntrareStocDto): Promise<MedicamentDto> {
    return this.dataSource.transaction(async (manager) => {
      const medicament = await this.lock(manager, id);
      if (Math.round(medicament.stocCurent * 100) + Math.round(dto.cantitate * 100) > 9999999999)
        throw validationError({ cantitate: 'Stocul rezultat nu poate depăși 99999999,99.' });
      await manager
        .getRepository(Medicament)
        .createQueryBuilder()
        .update(Medicament)
        .set({ stocCurent: () => '"stoc_curent" + CAST(:quantity AS numeric)' })
        .where('id = :id', { id })
        .setParameter('quantity', dto.cantitate)
        .execute();
      return this.toDto(await manager.getRepository(Medicament).findOneByOrFail({ id }));
    });
  }

  async adjustStock(id: number, dto: AjustareStocDto, actorId: number): Promise<MedicamentDto> {
    const result = await this.dataSource.transaction(async (manager) => {
      const medicament = await this.lock(manager, id);
      const before = medicament.stocCurent;
      medicament.stocCurent = dto.stocNou;
      const saved = await manager.getRepository(Medicament).save(medicament);
      return { before, medicament: this.toDto(saved) };
    });
    this.logger.log({
      actiune: 'ajustare-stoc',
      actorId,
      medicamentId: id,
      motiv: dto.motiv,
      stocInainte: result.before,
      stocDupa: result.medicament.stocCurent,
    });
    return result.medicament;
  }
}
