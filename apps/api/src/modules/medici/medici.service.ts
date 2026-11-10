import { ConflictException, Injectable, NotFoundException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { DataSource, In, MoreThan, Repository } from 'typeorm';
import { StatusProgramare, type MedicDto, type Paginated } from '@vetcare/shared';
import { Medic } from './medic.entity';
import { Utilizator } from '../utilizatori/utilizator.entity';
import { Programare } from '../programari/programare.entity';
import { QueryOptiuniMediciDto } from './dto/query-optiuni-medici.dto';
import { QueryMediciDto } from './dto/query-medici.dto';
import { CreateMedicDto } from './dto/create-medic.dto';
import { UpdateMedicDto } from './dto/update-medic.dto';
import { applyActiveFilter, applySearch, applySort, paginate } from '../../common/pagination';
import { clinicTime } from '../../common/time';

@Injectable()
export class MediciService {
  constructor(
    @InjectRepository(Medic) private readonly repository: Repository<Medic>,
    private readonly dataSource: DataSource,
  ) {}

  private toDto(medic: Medic, areCont: boolean): MedicDto {
    return {
      id: medic.id,
      nume: medic.nume,
      prenume: medic.prenume,
      specializare: medic.specializare,
      telefon: medic.telefon,
      email: medic.email,
      activ: medic.activ,
      areCont,
    };
  }

  async findAll(query: QueryMediciDto): Promise<Paginated<MedicDto>> {
    const builder = this.repository.createQueryBuilder('m');
    applyActiveFilter(builder, query, 'm.activ');
    applySearch(builder, query.search, ['m.nume', 'm.prenume', 'm.specializare']);
    applySort(builder, query, { nume: 'm.nume', specializare: 'm.specializare' }, 'nume');
    const result = await paginate(builder, query);
    const accounts = result.items.length
      ? await this.dataSource.getRepository(Utilizator).find({
          select: { medicId: true },
          where: { medicId: In(result.items.map((medic) => medic.id)) },
        })
      : [];
    const accountIds = new Set(accounts.map((account) => account.medicId));
    return {
      ...result,
      items: result.items.map((medic) => this.toDto(medic, accountIds.has(medic.id))),
    };
  }

  async findOne(id: number): Promise<MedicDto> {
    const medic = await this.repository.findOneBy({ id });
    if (!medic) throw new NotFoundException('Medicul nu a fost găsit.');
    const areCont = await this.dataSource.getRepository(Utilizator).existsBy({ medicId: id });
    return this.toDto(medic, areCont);
  }

  async create(dto: CreateMedicDto): Promise<MedicDto> {
    const medic = await this.repository.save(
      this.repository.create({
        ...dto,
        specializare: dto.specializare ?? null,
        telefon: dto.telefon ?? null,
        email: dto.email ?? null,
        activ: true,
      }),
    );
    return this.toDto(medic, false);
  }

  update(id: number, dto: UpdateMedicDto): Promise<MedicDto> {
    return this.dataSource.transaction(async (manager) => {
      const repository = manager.getRepository(Medic);
      // F5 must acquire this same doctor lock before creating or moving an appointment.
      const medic = await repository.findOne({
        where: { id },
        lock: { mode: 'pessimistic_write' },
      });
      if (!medic) throw new NotFoundException('Medicul nu a fost găsit.');
      if (dto.activ === false) {
        const future = await manager.getRepository(Programare).existsBy({
          medicId: id,
          status: StatusProgramare.PROGRAMATA,
          dataOra: MoreThan(clinicTime().toDate()),
        });
        if (future)
          throw new ConflictException(
            'Există programări viitoare. Anulați-le înainte de dezactivare.',
          );
        await manager.getRepository(Utilizator).update({ medicId: id }, { activ: false });
      }
      const saved = await repository.save(Object.assign(medic, dto));
      const areCont = await manager.getRepository(Utilizator).existsBy({ medicId: id });
      return this.toDto(saved, areCont);
    });
  }

  async options(query: QueryOptiuniMediciDto) {
    const builder = this.repository
      .createQueryBuilder('m')
      .where('m.activ = true')
      .orderBy('m.nume', 'ASC')
      .addOrderBy('m.prenume', 'ASC');
    if (query.faraCont === 'true') {
      builder.leftJoin(Utilizator, 'u', 'u.medicId = m.id').andWhere('u.id IS NULL');
    }
    const doctors = await builder.getMany();
    return doctors.map((doctor) => ({
      id: doctor.id,
      eticheta: `Dr. ${doctor.prenume} ${doctor.nume}`,
      specializare: doctor.specializare,
    }));
  }
}
