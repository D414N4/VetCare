import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import type { UtilizatorDto } from '@vetcare/shared';
import { DataSource, type EntityManager } from 'typeorm';
import { applySearch, applySort, paginate } from '../../common/pagination';
import { todayInClinic, validateDateRange } from '../../common/time';
import {
  assertVaccin,
  lockConsultatie,
  lockMedicament,
  validateRapel,
} from '../consultatii/clinical-rules';
import { VaccinareFieldsDto } from '../consultatii/dto/consultatii.dto';
import { lockPatientContext } from '../programari/context-locks';
import { CreateVaccinareDto, QueryVaccinariDto } from './dto/vaccinari.dto';
import { Vaccinare } from './vaccinare.entity';
import { toVaccinareDto } from './vaccinare.mapper';

@Injectable()
export class VaccinariService {
  constructor(private readonly dataSource: DataSource) {}

  private queryBuilder(manager: EntityManager) {
    return manager
      .getRepository(Vaccinare)
      .createQueryBuilder('v')
      .innerJoinAndSelect('v.animal', 'a')
      .innerJoinAndSelect('a.proprietar', 'owner')
      .innerJoinAndSelect('a.specie', 's')
      .innerJoinAndSelect('v.medicament', 'm');
  }

  private async load(id: number, manager: EntityManager) {
    const value = await this.queryBuilder(manager).where('v.id = :id', { id }).getOne();
    if (!value) throw new NotFoundException('Vaccinarea nu a fost găsită.');
    return toVaccinareDto(value);
  }

  async findAll(query: QueryVaccinariDto) {
    validateDateRange(query.de, query.pana);
    const builder = this.queryBuilder(this.dataSource.manager);
    if (query.animalId !== undefined)
      builder.andWhere('v.animalId = :animalId', { animalId: query.animalId });
    if (query.medicamentId !== undefined)
      builder.andWhere('v.medicamentId = :medicamentId', { medicamentId: query.medicamentId });
    if (query.externa !== undefined)
      builder.andWhere(
        query.externa === 'true' ? 'v.consultatieId IS NULL' : 'v.consultatieId IS NOT NULL',
      );
    if (query.de) builder.andWhere('v.dataAdministrarii >= :de', { de: query.de });
    if (query.pana) builder.andWhere('v.dataAdministrarii <= :pana', { pana: query.pana });
    applySearch(builder, query.search, [
      'a.nume',
      'owner.nume',
      'owner.prenume',
      'm.denumire',
      'v.serieLot',
    ]);
    applySort(
      builder,
      query,
      { dataAdministrarii: 'v.dataAdministrarii', dataRapel: 'v.dataRapel' },
      'dataAdministrarii',
      'desc',
    );
    const result = await paginate(builder, query);
    return { ...result, items: result.items.map(toVaccinareDto) };
  }

  create(dto: CreateVaccinareDto) {
    if (dto.dataAdministrarii > todayInClinic())
      throw new BadRequestException('Data administrării nu poate fi în viitor.');
    validateRapel(dto.dataAdministrarii, dto.dataRapel);
    return this.dataSource.transaction(async (manager) => {
      const context = await lockPatientContext(manager, dto.animalId, []);
      if (!context.animal.activ || !context.owner.activ)
        throw new BadRequestException('Animalul selectat este inactiv.');
      const medicament = await lockMedicament(manager, dto.medicamentId);
      assertVaccin(medicament);
      const repository = manager.getRepository(Vaccinare);
      const value = await repository.save(
        repository.create({
          ...dto,
          consultatieId: null,
          dataRapel: dto.dataRapel ?? null,
          serieLot: dto.serieLot ?? null,
          observatii: dto.observatii ?? null,
        }),
      );
      return this.load(value.id, manager);
    });
  }

  update(id: number, dto: VaccinareFieldsDto, user: UtilizatorDto) {
    return this.dataSource.transaction(async (manager) => {
      const repository = manager.getRepository(Vaccinare);
      const snapshot = await repository.findOneBy({ id });
      if (!snapshot) throw new NotFoundException('Vaccinarea nu a fost găsită.');
      // Clinical updates always lock the consultation before the vaccination line.
      if (snapshot.consultatieId !== null)
        await lockConsultatie(manager, snapshot.consultatieId, user);
      const value = await repository.findOne({
        where: { id },
        lock: { mode: 'pessimistic_write' },
      });
      if (!value) throw new NotFoundException('Vaccinarea nu a fost găsită.');
      if (value.consultatieId !== snapshot.consultatieId)
        throw new ConflictException(
          'Asocierile vaccinării s-au schimbat între timp. Reîncărcați datele.',
        );
      validateRapel(
        value.dataAdministrarii,
        dto.dataRapel === undefined ? value.dataRapel : dto.dataRapel,
      );
      Object.assign(value, dto);
      await repository.save(value);
      return this.load(id, manager);
    });
  }

  remove(id: number) {
    return this.dataSource.transaction(async (manager) => {
      const repository = manager.getRepository(Vaccinare);
      const snapshot = await repository.findOneBy({ id });
      if (!snapshot) throw new NotFoundException('Vaccinarea nu a fost găsită.');
      if (snapshot.consultatieId !== null)
        throw new ConflictException(
          'Vaccinarea aparține unei consultații și se modifică din consultație.',
        );
      const value = await repository.findOne({
        where: { id },
        lock: { mode: 'pessimistic_write' },
      });
      if (!value) throw new NotFoundException('Vaccinarea nu a fost găsită.');
      if (value.consultatieId !== null)
        throw new ConflictException(
          'Vaccinarea aparține unei consultații și se modifică din consultație.',
        );
      await repository.delete({ id });
    });
  }
}
