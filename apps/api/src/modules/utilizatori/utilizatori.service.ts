import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { DataSource, EntityManager, Repository } from 'typeorm';
import { hash } from 'bcrypt';
import { Rol, type Paginated, type UtilizatorDto } from '@vetcare/shared';
import { Utilizator } from './utilizator.entity';
import { Medic } from '../medici/medic.entity';
import { CreateUtilizatorDto } from './dto/create-utilizator.dto';
import { UpdateUtilizatorDto } from './dto/update-utilizator.dto';
import { QueryUtilizatoriDto } from './dto/query-utilizatori.dto';
import { applyActiveFilter, applySearch, applySort, paginate } from '../../common/pagination';

@Injectable()
export class UtilizatoriService {
  constructor(
    @InjectRepository(Utilizator) private readonly repository: Repository<Utilizator>,
    private readonly dataSource: DataSource,
  ) {}

  toDto(user: Utilizator): UtilizatorDto {
    return {
      id: user.id,
      email: user.email,
      numeComplet: user.numeComplet,
      rol: user.rol,
      medicId: user.medicId,
      medic: user.medic
        ? { id: user.medic.id, nume: user.medic.nume, prenume: user.medic.prenume }
        : null,
      activ: user.activ,
      creatLa: user.creatLa.toISOString(),
    };
  }

  async findAll(query: QueryUtilizatoriDto): Promise<Paginated<UtilizatorDto>> {
    const builder = this.repository.createQueryBuilder('u').leftJoinAndSelect('u.medic', 'm');
    applyActiveFilter(builder, query, 'u.activ');
    applySearch(builder, query.search, ['u.email', 'u.numeComplet']);
    if (query.rol) builder.andWhere('u.rol = :role', { role: query.rol });
    applySort(
      builder,
      query,
      { numeComplet: 'u.numeComplet', email: 'u.email', rol: 'u.rol', creatLa: 'u.creatLa' },
      'numeComplet',
    );
    const result = await paginate(builder, query);
    return { ...result, items: result.items.map((user) => this.toDto(user)) };
  }

  findForSession(id: number): Promise<Utilizator | null> {
    return this.repository.findOne({ where: { id }, relations: { medic: true } });
  }

  findForLogin(email: string): Promise<Utilizator | null> {
    return this.repository
      .createQueryBuilder('u')
      .addSelect('u.parolaHash')
      .leftJoinAndSelect('u.medic', 'm')
      .where('u.email = :email', { email: email.trim().toLowerCase() })
      .getOne();
  }

  async findOne(id: number): Promise<UtilizatorDto> {
    const user = await this.findForSession(id);
    if (!user) throw new NotFoundException('Utilizatorul nu a fost găsit.');
    return this.toDto(user);
  }

  private async validateDoctor(
    manager: EntityManager,
    role: Rol,
    medicId: number | null,
    doctor: Medic | null,
    userId = 0,
  ): Promise<void> {
    if (role !== Rol.MEDIC) {
      if (medicId !== null) throw new BadRequestException('Selectați un medic activ fără cont.');
      return;
    }
    if (medicId === null) throw new BadRequestException('Selectați un medic activ fără cont.');
    if (!doctor?.activ) throw new BadRequestException('Selectați un medic activ fără cont.');
    const existing = await manager.getRepository(Utilizator).findOne({ where: { medicId } });
    if (existing && existing.id !== userId)
      throw new BadRequestException('Selectați un medic activ fără cont.');
  }

  private lockDoctor(manager: EntityManager, id: number): Promise<Medic | null> {
    return manager.getRepository(Medic).findOne({
      where: { id },
      lock: { mode: 'pessimistic_write' },
    });
  }

  async create(dto: CreateUtilizatorDto): Promise<UtilizatorDto> {
    const passwordHash = await hash(dto.parola, 10);
    return this.dataSource.transaction(async (manager) => {
      const medicId = dto.medicId ?? null;
      const doctor =
        dto.rol === Rol.MEDIC && medicId !== null ? await this.lockDoctor(manager, medicId) : null;
      await this.validateDoctor(manager, dto.rol, medicId, doctor);
      const repository = manager.getRepository(Utilizator);
      const saved = await repository.save(
        repository.create({
          email: dto.email.trim().toLowerCase(),
          numeComplet: dto.numeComplet.trim(),
          rol: dto.rol,
          medicId,
          parolaHash: passwordHash,
          activ: true,
        }),
      );
      const user = await repository.findOneOrFail({
        where: { id: saved.id },
        relations: { medic: true },
      });
      return this.toDto(user);
    });
  }

  async update(id: number, dto: UpdateUtilizatorDto, actor: UtilizatorDto): Promise<UtilizatorDto> {
    return this.dataSource.transaction(async (manager) => {
      const repository = manager.getRepository(Utilizator);
      const snapshot = await repository.findOne({ where: { id } });
      if (!snapshot) throw new NotFoundException('Utilizatorul nu a fost găsit.');
      const previousRole = snapshot.rol;
      const previousMedicId = snapshot.medicId;
      const role = dto.rol ?? previousRole;
      const medicId =
        role === Rol.MEDIC
          ? dto.medicId === undefined
            ? previousMedicId
            : dto.medicId
          : (dto.medicId ?? null);
      const doctorIds = [...new Set([previousMedicId, medicId])]
        .filter((doctorId): doctorId is number => doctorId !== null)
        .sort((left, right) => left - right);
      const doctors = new Map<number, Medic | null>();
      // Match doctor deactivation and account creation: doctors (ascending), then account.
      for (const doctorId of doctorIds) {
        doctors.set(doctorId, await this.lockDoctor(manager, doctorId));
      }
      const user = await repository.findOne({ where: { id }, lock: { mode: 'pessimistic_write' } });
      if (!user) throw new NotFoundException('Utilizatorul nu a fost găsit.');
      if (user.rol !== previousRole || user.medicId !== previousMedicId) {
        throw new ConflictException(
          'Contul a fost modificat între timp. Reîncărcați datele și încercați din nou.',
        );
      }
      if (
        id === actor.id &&
        (dto.activ === false || (dto.rol !== undefined && dto.rol !== user.rol))
      ) {
        throw new ConflictException('Nu vă puteți dezactiva sau schimba rolul propriului cont.');
      }
      if (role !== user.rol || medicId !== user.medicId || dto.activ === true) {
        await this.validateDoctor(
          manager,
          role,
          medicId,
          medicId === null ? null : (doctors.get(medicId) ?? null),
          user.id,
        );
      }
      if (dto.email !== undefined) user.email = dto.email.trim().toLowerCase();
      if (dto.numeComplet !== undefined) user.numeComplet = dto.numeComplet.trim();
      user.rol = role;
      user.medicId = medicId;
      if (dto.activ !== undefined) user.activ = dto.activ;
      await repository.save(user);
      return this.toDto(
        await repository.findOneOrFail({ where: { id }, relations: { medic: true } }),
      );
    });
  }

  async resetPassword(id: number, password: string): Promise<void> {
    const result = await this.repository.update(id, { parolaHash: await hash(password, 10) });
    if (result.affected !== 1) throw new NotFoundException('Utilizatorul nu a fost găsit.');
  }
}
