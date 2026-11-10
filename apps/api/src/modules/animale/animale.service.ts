import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { DataSource, MoreThan, Repository, type EntityManager } from 'typeorm';
import { StatusProgramare, type AnimalDto, type Paginated } from '@vetcare/shared';
import { Animal } from './animal.entity';
import { toAnimalDto } from './animal.mapper';
import { Proprietar } from '../proprietari/proprietar.entity';
import { lockProprietari } from '../proprietari/proprietar-locks';
import { Specie } from '../specii/specie.entity';
import { Programare } from '../programari/programare.entity';
import { Consultatie } from '../consultatii/consultatie.entity';
import { Vaccinare } from '../vaccinari/vaccinare.entity';
import { CreateAnimalDto } from './dto/create-animal.dto';
import { UpdateAnimalDto } from './dto/update-animal.dto';
import { QueryAnimaleDto, QueryOptiuniAnimaleDto } from './dto/query-animale.dto';
import { applyActiveFilter, applySearch, applySort, paginate } from '../../common/pagination';
import { clinicTime, todayInClinic } from '../../common/time';

@Injectable()
export class AnimaleService {
  constructor(
    @InjectRepository(Animal) private readonly repository: Repository<Animal>,
    private readonly dataSource: DataSource,
  ) {}

  private queryBuilder() {
    return this.repository
      .createQueryBuilder('a')
      .innerJoinAndSelect('a.proprietar', 'p')
      .innerJoinAndSelect('a.specie', 's');
  }

  async findAll(query: QueryAnimaleDto): Promise<Paginated<AnimalDto>> {
    const builder = this.queryBuilder();
    applyActiveFilter(builder, query, 'a.activ');
    if (query.specieId !== undefined)
      builder.andWhere('a.specieId = :specieId', { specieId: query.specieId });
    if (query.proprietarId !== undefined)
      builder.andWhere('a.proprietarId = :proprietarId', { proprietarId: query.proprietarId });
    applySearch(builder, query.search, [
      'a.nume',
      'a.microcip',
      'p.nume',
      'p.prenume',
      'p.telefon',
    ]);
    applySort(
      builder,
      query,
      {
        nume: 'a.nume',
        specie: 's.denumire',
        proprietar: 'p.nume',
        dataNasterii: 'a.dataNasterii',
        creatLa: 'a.creatLa',
      },
      'nume',
    );
    const result = await paginate(builder, query);
    return { ...result, items: result.items.map(toAnimalDto) };
  }

  async findOne(id: number): Promise<AnimalDto> {
    const animal = await this.repository.findOne({
      where: { id },
      relations: { specie: true, proprietar: true },
    });
    if (!animal) throw new NotFoundException('Animalul nu a fost găsit.');
    return toAnimalDto(animal);
  }

  async options(query: QueryOptiuniAnimaleDto) {
    const builder = this.queryBuilder().where('a.activ = true').andWhere('p.activ = true');
    applySearch(builder, query.search, [
      'a.nume',
      'a.microcip',
      'p.nume',
      'p.prenume',
      'p.telefon',
    ]);
    const animals = await builder
      .orderBy('a.nume', 'ASC')
      .addOrderBy('a.id', 'ASC')
      .take(20)
      .getMany();
    return animals.map((animal) => ({
      id: animal.id,
      eticheta: `${animal.nume} (${animal.specie.denumire}) — ${animal.proprietar.nume} ${animal.proprietar.prenume}`,
      proprietarId: animal.proprietarId,
    }));
  }

  private requireActiveOwner(owner: Proprietar): void {
    if (!owner.activ) throw new BadRequestException('Proprietarul selectat este inactiv.');
  }

  private async validateFields(
    manager: EntityManager,
    dto: UpdateAnimalDto,
    id?: number,
  ): Promise<void> {
    if (dto.dataNasterii && dto.dataNasterii > todayInClinic())
      throw new BadRequestException('Data nașterii nu poate fi în viitor.');
    if (dto.microcip) {
      const existing = await manager.getRepository(Animal).findOneBy({ microcip: dto.microcip });
      if (existing && existing.id !== id)
        throw new ConflictException('Există deja un animal cu acest microcip.');
    }
  }

  private async findSpecies(manager: EntityManager, id: number): Promise<Specie> {
    const species = await manager.getRepository(Specie).findOneBy({ id });
    if (!species) throw new BadRequestException('Specia selectată nu există.');
    return species;
  }

  create(dto: CreateAnimalDto): Promise<AnimalDto> {
    return this.dataSource.transaction(async (manager) => {
      const owners = await lockProprietari(manager, [dto.proprietarId]);
      const owner = owners.get(dto.proprietarId);
      if (!owner) throw new BadRequestException('Proprietarul selectat nu există.');
      this.requireActiveOwner(owner);
      const species = await this.findSpecies(manager, dto.specieId);
      await this.validateFields(manager, dto);
      const repository = manager.getRepository(Animal);
      const animal = await repository.save(
        repository.create({
          ...dto,
          rasa: dto.rasa ?? null,
          dataNasterii: dto.dataNasterii ?? null,
          culoare: dto.culoare ?? null,
          microcip: dto.microcip ?? null,
          sterilizat: dto.sterilizat ?? false,
          activ: dto.activ ?? true,
          observatii: dto.observatii ?? null,
        }),
      );
      return toAnimalDto(Object.assign(animal, { proprietar: owner, specie: species }));
    });
  }

  private async lockAnimal(
    manager: EntityManager,
    id: number,
    newOwnerId?: number,
  ): Promise<{ animal: Animal; owners: Map<number, Proprietar> }> {
    const repository = manager.getRepository(Animal);
    const snapshot = await repository.findOneBy({ id });
    if (!snapshot) throw new NotFoundException('Animalul nu a fost găsit.');
    const owners = await lockProprietari(manager, [
      snapshot.proprietarId,
      newOwnerId ?? snapshot.proprietarId,
    ]);
    const animal = await repository.findOne({ where: { id }, lock: { mode: 'pessimistic_write' } });
    if (!animal) throw new NotFoundException('Animalul nu a fost găsit.');
    // Do not acquire another owner lock under the animal lock if the snapshot became stale.
    if (animal.proprietarId !== snapshot.proprietarId || !owners.has(snapshot.proprietarId))
      throw new ConflictException(
        'Proprietarul animalului s-a schimbat între timp. Reîncărcați datele și încercați din nou.',
      );
    return { animal, owners };
  }

  update(id: number, dto: UpdateAnimalDto): Promise<AnimalDto> {
    return this.dataSource.transaction(async (manager) => {
      const { animal, owners } = await this.lockAnimal(manager, id, dto.proprietarId);
      const ownerId = dto.proprietarId ?? animal.proprietarId;
      const owner = owners.get(ownerId);
      if (!owner) throw new BadRequestException('Proprietarul selectat nu există.');
      if (ownerId !== animal.proprietarId || (dto.activ === true && !animal.activ))
        this.requireActiveOwner(owner);
      if (
        dto.activ === false &&
        (await manager.getRepository(Programare).existsBy({
          animalId: id,
          status: StatusProgramare.PROGRAMATA,
          dataOra: MoreThan(clinicTime().toDate()),
        }))
      ) {
        throw new ConflictException(
          'Există programări viitoare. Anulați-le înainte de dezactivare.',
        );
      }
      const species = await this.findSpecies(manager, dto.specieId ?? animal.specieId);
      await this.validateFields(manager, dto, id);
      const saved = await manager.getRepository(Animal).save(Object.assign(animal, dto));
      return toAnimalDto(Object.assign(saved, { proprietar: owner, specie: species }));
    });
  }

  async remove(id: number): Promise<void> {
    await this.dataSource.transaction(async (manager) => {
      await this.lockAnimal(manager, id);
      if (
        (await manager.getRepository(Programare).existsBy({ animalId: id })) ||
        (await manager.getRepository(Consultatie).existsBy({ animalId: id })) ||
        (await manager.getRepository(Vaccinare).existsBy({ animalId: id }))
      ) {
        throw new ConflictException(
          'Înregistrarea este folosită în alte evidențe și nu poate fi ștearsă. O puteți dezactiva.',
        );
      }
      await manager.getRepository(Animal).delete(id);
    });
  }
}
