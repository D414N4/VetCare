import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { DataSource, Repository, type EntityManager } from 'typeorm';
import { PROGRAM_CLINICA, Rol, StatusProgramare, type UtilizatorDto } from '@vetcare/shared';
import { applySearch, applySort, paginate } from '../../common/pagination';
import {
  clinicDateTime,
  clinicDayBounds,
  isValidSlot,
  isWithinBusinessHours,
  todayInClinic,
  validateDateRange,
} from '../../common/time';
import { validationError } from '../../common/validation';
import { Animal } from '../animale/animal.entity';
import { Consultatie } from '../consultatii/consultatie.entity';
import { Medic } from '../medici/medic.entity';
import { lockProprietari } from '../proprietari/proprietar-locks';
import { CreateProgramareDto } from './dto/create-programare.dto';
import {
  QueryCalendarDto,
  QueryIntervaleLibereDto,
  QueryListaProgramariDto,
  QueryProgramariDto,
} from './dto/query-programari.dto';
import { UpdateProgramareDto } from './dto/update-programare.dto';
import { Programare } from './programare.entity';
import { toProgramareDto, type ProgramareWithConsultatie } from './programare.mapper';

const INACTIVE = 'Animalul sau medicul selectat este inactiv.';
const SLOT = 'Ora și durata trebuie să fie multipli de 15 minute.';
const CONCURRENT =
  'Asocierile programării s-au schimbat între timp. Reîncărcați datele și încercați din nou.';

@Injectable()
export class ProgramariService {
  constructor(
    @InjectRepository(Programare) private readonly repository: Repository<Programare>,
    private readonly dataSource: DataSource,
  ) {}

  private queryBuilder(manager?: EntityManager) {
    return (manager?.getRepository(Programare) ?? this.repository)
      .createQueryBuilder('p')
      .innerJoinAndSelect('p.animal', 'a')
      .innerJoinAndSelect('a.proprietar', 'owner')
      .innerJoinAndSelect('a.specie', 's')
      .innerJoinAndSelect('p.medic', 'm')
      .leftJoinAndSelect('p.creatDe', 'u')
      .leftJoinAndMapOne('p.consultatie', Consultatie, 'c', 'c.programareId = p.id');
  }

  private filteredQuery(query: QueryProgramariDto, user: UtilizatorDto) {
    validateDateRange(query.de, query.pana);
    const builder = this.queryBuilder();
    const ids = user.rol === Rol.MEDIC ? [this.ownMedic(user)] : query.medicId;
    if (ids?.length) builder.andWhere('p.medicId IN (:...medicIds)', { medicIds: ids });
    if (query.status?.length)
      builder.andWhere('p.status IN (:...statuses)', { statuses: query.status });
    if (query.animalId !== undefined)
      builder.andWhere('p.animalId = :animalId', { animalId: query.animalId });
    if (query.de)
      builder.andWhere('p.dataOra >= :start', { start: clinicDayBounds(query.de).start });
    if (query.pana) builder.andWhere('p.dataOra < :end', { end: clinicDayBounds(query.pana).end });
    return builder;
  }

  private ownMedic(user: UtilizatorDto): number {
    if (user.medicId === null)
      throw new ForbiddenException('Puteți vedea doar programările proprii.');
    return user.medicId;
  }

  async calendar(query: QueryCalendarDto, user: UtilizatorDto) {
    if (!query.de || !query.pana) throw validationError({ de: 'Perioada este obligatorie.' });
    validateDateRange(query.de, query.pana, 62);
    const values = await this.filteredQuery(query, user)
      .orderBy('p.dataOra', 'ASC')
      .addOrderBy('p.id', 'ASC')
      .getMany();
    return values.map(toProgramareDto);
  }

  async findAll(query: QueryListaProgramariDto, user: UtilizatorDto) {
    const builder = this.filteredQuery(query, user);
    applySearch(builder, query.search, ['a.nume', 'owner.nume', 'owner.prenume', 'p.motiv']);
    applySort(builder, query, { dataOra: 'p.dataOra' }, 'dataOra', 'desc');
    const result = await paginate(builder, query);
    return { ...result, items: result.items.map(toProgramareDto) };
  }

  private async load(id: number, manager?: EntityManager): Promise<ProgramareWithConsultatie> {
    const value = await this.queryBuilder(manager).where('p.id = :id', { id }).getOne();
    if (!value) throw new NotFoundException('Programarea nu a fost găsită.');
    return value;
  }

  async findOne(id: number, user: UtilizatorDto) {
    const value = await this.load(id);
    if (user.rol === Rol.MEDIC && value.medicId !== this.ownMedic(user))
      throw new ForbiddenException('Puteți vedea doar programările proprii.');
    return toProgramareDto(value);
  }

  private async lockContext(manager: EntityManager, animalId: number, medicIds: number[]) {
    const animals = manager.getRepository(Animal);
    const snapshot = await animals.findOneBy({ id: animalId });
    if (!snapshot) throw new BadRequestException('Animalul selectat nu există.');
    const owners = await lockProprietari(manager, [snapshot.proprietarId]);
    const animal = await animals.findOne({
      where: { id: animalId },
      lock: { mode: 'pessimistic_write' },
    });
    if (
      !animal ||
      animal.proprietarId !== snapshot.proprietarId ||
      !owners.has(animal.proprietarId)
    )
      throw new ConflictException(CONCURRENT);
    const medics = new Map<number, Medic>();
    for (const id of [...new Set(medicIds)].sort((a, b) => a - b)) {
      const medic = await manager.getRepository(Medic).findOne({
        where: { id },
        lock: { mode: 'pessimistic_write' },
      });
      if (!medic) throw new BadRequestException('Medicul selectat nu există.');
      medics.set(id, medic);
    }
    return { animal, owner: owners.get(animal.proprietarId)!, medics };
  }

  private async validateCandidate(
    manager: EntityManager,
    candidate: { medicId: number; dataOra: Date; durataMin: number },
    id: number,
    newContext: boolean,
    active: boolean,
  ): Promise<Date> {
    if (newContext && !active) throw new BadRequestException(INACTIVE);
    if (!isValidSlot(candidate.dataOra, candidate.durataMin)) throw new BadRequestException(SLOT);
    if (!isWithinBusinessHours(candidate.dataOra, candidate.durataMin))
      throw new BadRequestException(
        'Programarea trebuie să fie de luni până vineri, între 09:00 și 17:00.',
      );
    if (newContext && candidate.dataOra.getTime() < Date.now())
      throw new BadRequestException('Programarea nu poate fi în trecut.');
    const end = new Date(candidate.dataOra.getTime() + candidate.durataMin * 60_000);
    const overlap = await manager
      .getRepository(Programare)
      .createQueryBuilder('p')
      .where('p.medicId = :medicId', { medicId: candidate.medicId })
      .andWhere('p.status IN (:...statuses)', {
        statuses: [StatusProgramare.PROGRAMATA, StatusProgramare.EFECTUATA],
      })
      .andWhere('p.id <> :id', { id })
      .andWhere('p.dataOra < :end AND p.dataOraSfarsit > :start', {
        start: candidate.dataOra,
        end,
      })
      .getExists();
    if (overlap) throw new ConflictException('Medicul are deja o programare în intervalul ales.');
    return end;
  }

  create(dto: CreateProgramareDto, user: UtilizatorDto) {
    return this.dataSource.transaction(async (manager) => {
      const { animal, owner, medics } = await this.lockContext(manager, dto.animalId, [
        dto.medicId,
      ]);
      const start = new Date(dto.dataOra);
      const end = await this.validateCandidate(
        manager,
        { ...dto, dataOra: start },
        0,
        true,
        animal.activ && owner.activ && medics.get(dto.medicId)!.activ,
      );
      const repository = manager.getRepository(Programare);
      const value = await repository.save(
        repository.create({
          animalId: dto.animalId,
          medicId: dto.medicId,
          dataOra: start,
          dataOraSfarsit: end,
          motiv: dto.motiv,
          status: StatusProgramare.PROGRAMATA,
          creatDeId: user.id,
        }),
      );
      return toProgramareDto(await this.load(value.id, manager));
    });
  }

  update(id: number, dto: UpdateProgramareDto) {
    return this.dataSource.transaction(async (manager) => {
      const repository = manager.getRepository(Programare);
      const snapshot = await repository.findOneBy({ id });
      if (!snapshot) throw new NotFoundException('Programarea nu a fost găsită.');
      const context = await this.lockContext(manager, snapshot.animalId, [
        snapshot.medicId,
        dto.medicId ?? snapshot.medicId,
      ]);
      const value = await repository.findOne({
        where: { id },
        lock: { mode: 'pessimistic_write' },
      });
      if (!value) throw new NotFoundException('Programarea nu a fost găsită.');
      if (value.animalId !== snapshot.animalId || value.medicId !== snapshot.medicId)
        throw new ConflictException(CONCURRENT);
      if (value.status !== StatusProgramare.PROGRAMATA)
        throw new ConflictException('Doar programările active pot fi modificate.');
      const candidate = {
        medicId: dto.medicId ?? value.medicId,
        dataOra: dto.dataOra === undefined ? value.dataOra : new Date(dto.dataOra),
        durataMin:
          dto.durataMin ?? (value.dataOraSfarsit.getTime() - value.dataOra.getTime()) / 60_000,
      };
      // Historical metadata edits do not create a new scheduling context (BR-06/BR-12).
      const newContext =
        candidate.medicId !== value.medicId ||
        candidate.dataOra.getTime() !== value.dataOra.getTime() ||
        candidate.durataMin !== (value.dataOraSfarsit.getTime() - value.dataOra.getTime()) / 60_000;
      const end = await this.validateCandidate(
        manager,
        candidate,
        id,
        newContext,
        context.animal.activ && context.owner.activ && context.medics.get(candidate.medicId)!.activ,
      );
      Object.assign(value, {
        medicId: candidate.medicId,
        dataOra: candidate.dataOra,
        dataOraSfarsit: end,
        motiv: dto.motiv ?? value.motiv,
      });
      await repository.save(value);
      return toProgramareDto(await this.load(id, manager));
    });
  }

  changeStatus(id: number, status: 'anulata' | 'neprezentat') {
    return this.dataSource.transaction(async (manager) => {
      const repository = manager.getRepository(Programare);
      const value = await repository.findOne({
        where: { id },
        lock: { mode: 'pessimistic_write' },
      });
      if (!value) throw new NotFoundException('Programarea nu a fost găsită.');
      if (
        value.status !== StatusProgramare.PROGRAMATA ||
        (status === StatusProgramare.NEPREZENTAT && value.dataOra.getTime() >= Date.now())
      )
        throw new ConflictException('Tranziție de status nepermisă.');
      value.status = status;
      await repository.save(value);
      return toProgramareDto(await this.load(id, manager));
    });
  }

  async freeSlots(query: QueryIntervaleLibereDto) {
    validateDateRange(query.data, query.data);
    const medic = await this.dataSource.getRepository(Medic).findOneBy({ id: query.medicId });
    if (!medic) throw new BadRequestException('Medicul selectat nu există.');
    if (!medic.activ) throw new BadRequestException(INACTIVE);
    const opening = clinicDateTime(query.data, PROGRAM_CLINICA.oraStart);
    if (!isValidSlot(opening, query.durataMin)) throw new BadRequestException(SLOT);
    if (query.data < todayInClinic() || !isWithinBusinessHours(opening, query.durataMin)) return [];
    const bounds = clinicDayBounds(query.data);
    const occupied = await this.repository
      .createQueryBuilder('p')
      .where('p.medicId = :medicId', { medicId: query.medicId })
      .andWhere('p.status IN (:...statuses)', {
        statuses: [StatusProgramare.PROGRAMATA, StatusProgramare.EFECTUATA],
      })
      .andWhere('p.dataOra < :end AND p.dataOraSfarsit > :start', bounds)
      .getMany();
    const slots: { start: string; sfarsit: string }[] = [];
    const now = Date.now();
    for (
      let start = opening;
      isWithinBusinessHours(start, query.durataMin);
      start = start.add(PROGRAM_CLINICA.pasMinute, 'minute')
    ) {
      const end = start.add(query.durataMin, 'minute');
      if (
        start.valueOf() <= now ||
        occupied.some(
          (value) =>
            value.dataOra.getTime() < end.valueOf() &&
            value.dataOraSfarsit.getTime() > start.valueOf(),
        )
      )
        continue;
      slots.push({ start: start.toISOString(), sfarsit: end.toISOString() });
    }
    return slots;
  }
}
