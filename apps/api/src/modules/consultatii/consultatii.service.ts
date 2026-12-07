import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import {
  Rol,
  StatusProgramare,
  type ConsultatieDto,
  type ConsultatieListItemDto,
  type PrescriptieDto,
  type ServiciuPrestatDto,
  type UtilizatorDto,
} from '@vetcare/shared';
import { DataSource, type EntityManager } from 'typeorm';
import { toNumber } from '../../common/numeric';
import { applySearch, applySort, paginate } from '../../common/pagination';
import { clinicDayBounds, toClinicDate, todayInClinic, validateDateRange } from '../../common/time';
import { validationError } from '../../common/validation';
import { toAnimalDto } from '../animale/animal.mapper';
import { Factura } from '../facturi/factura.entity';
import { lockPatientContext } from '../programari/context-locks';
import { Programare } from '../programari/programare.entity';
import { Serviciu } from '../servicii/serviciu.entity';
import { Vaccinare } from '../vaccinari/vaccinare.entity';
import { toVaccinareDto } from '../vaccinari/vaccinare.mapper';
import {
  assertVaccin,
  decreaseStock,
  INACTIVE_CATALOG,
  lockConsultatie,
  lockMedicament,
  restoreStock,
  validateRapel,
} from './clinical-rules';
import { Consultatie } from './consultatie.entity';
import {
  AddPrescriptieDto,
  AddServiciuDto,
  AddVaccinareDto,
  CreateConsultatieDto,
  QueryConsultatiiDto,
  UpdateConsultatieDto,
  UpdatePrescriptieDto,
  UpdateServiciuPrestatDto,
} from './dto/consultatii.dto';
import { Prescriptie } from './prescriptie.entity';
import { ServiciuPrestat } from './serviciu-prestat.entity';

const DUPLICATE = 'Programarea are deja o consultație.';
const PROGRAMARE =
  'Consultația se poate deschide doar pentru o programare activă din ziua curentă sau anterioară.';
type WithFactura = Consultatie & { facturaActiva: Factura | null };

@Injectable()
export class ConsultatiiService {
  constructor(private readonly dataSource: DataSource) {}

  private queryBuilder(manager: EntityManager) {
    return manager
      .getRepository(Consultatie)
      .createQueryBuilder('c')
      .innerJoinAndSelect('c.animal', 'a')
      .innerJoinAndSelect('a.proprietar', 'owner')
      .innerJoinAndSelect('a.specie', 's')
      .innerJoinAndSelect('c.medic', 'm')
      .leftJoinAndMapOne(
        'c.facturaActiva',
        Factura,
        'f',
        "f.consultatieId = c.id AND f.status IN ('emisa', 'platita')",
      );
  }

  private factura(value: WithFactura) {
    const f = value.facturaActiva;
    return f ? { id: f.id, numar: f.numar, status: f.status, total: toNumber(f.total) } : null;
  }

  async findAll(query: QueryConsultatiiDto) {
    validateDateRange(query.de, query.pana);
    const builder = this.queryBuilder(this.dataSource.manager);
    if (query.animalId !== undefined)
      builder.andWhere('c.animalId = :animalId', { animalId: query.animalId });
    if (query.medicId !== undefined)
      builder.andWhere('c.medicId = :medicId', { medicId: query.medicId });
    if (query.inchisa !== undefined)
      builder.andWhere('c.inchisa = :inchisa', { inchisa: query.inchisa === 'true' });
    if (query.facturata !== undefined)
      builder.andWhere(query.facturata === 'true' ? 'f.id IS NOT NULL' : 'f.id IS NULL');
    if (query.de)
      builder.andWhere('c.dataOra >= :start', { start: clinicDayBounds(query.de).start });
    if (query.pana) builder.andWhere('c.dataOra < :end', { end: clinicDayBounds(query.pana).end });
    applySearch(builder, query.search, ['a.nume', 'owner.nume', 'owner.prenume', 'c.diagnostic']);
    applySort(builder, query, { dataOra: 'c.dataOra' }, 'dataOra', 'desc');
    const result = await paginate(builder, query);
    return {
      ...result,
      items: result.items.map((row): ConsultatieListItemDto => {
        const value = row as WithFactura;
        return {
          id: value.id,
          dataOra: value.dataOra.toISOString(),
          programareId: value.programareId,
          animal: {
            id: value.animal.id,
            nume: value.animal.nume,
            specie: value.animal.specie.denumire,
          },
          proprietar: toAnimalDto(value.animal).proprietar,
          medic: { id: value.medic.id, nume: value.medic.nume, prenume: value.medic.prenume },
          diagnostic: value.diagnostic,
          inchisa: value.inchisa,
          facturaActiva: this.factura(value),
        };
      }),
    };
  }

  get(id: number, user: UtilizatorDto): Promise<ConsultatieDto> {
    // Lines and SQL totals come from separate queries, so they must share one snapshot.
    return this.dataSource.transaction('REPEATABLE READ', async (manager) => {
      await manager.query('SET TRANSACTION READ ONLY');
      return this.findOne(id, user, manager);
    });
  }

  async findOne(id: number, user: UtilizatorDto, manager: EntityManager): Promise<ConsultatieDto> {
    const value = (await this.queryBuilder(manager)
      .where('c.id = :id', { id })
      .getOne()) as WithFactura | null;
    if (!value) throw new NotFoundException('Consultația nu a fost găsită.');
    const servicii = await manager.getRepository(ServiciuPrestat).find({
      where: { consultatieId: id },
      relations: { serviciu: true },
      order: { id: 'ASC' },
    });
    const prescriptii = await manager.getRepository(Prescriptie).find({
      where: { consultatieId: id },
      relations: { medicament: true },
      order: { id: 'ASC' },
    });
    const vaccinari = await manager.getRepository(Vaccinare).find({
      where: { consultatieId: id },
      relations: { animal: { proprietar: true, specie: true }, medicament: true },
      order: { id: 'ASC' },
    });
    const amounts: { tip: 'servicii' | 'medicamente'; id: number; valoare: string }[] =
      await manager.query(
        `SELECT 'servicii' AS tip, id, round(cantitate * pret_aplicat, 2)::text AS valoare
       FROM servicii_prestate WHERE consultatie_id = $1
       UNION ALL
       SELECT 'medicamente', id, CASE WHEN eliberat THEN round(cantitate * pret_aplicat, 2) ELSE 0 END::text
       FROM prescriptii WHERE consultatie_id = $1`,
        [id],
      );
    const [totals]: { servicii: string; medicamente: string; total: string; valid: boolean }[] =
      await manager.query(
        `WITH linii AS (
         SELECT 's' AS tip, round(cantitate * pret_aplicat, 2) AS valoare FROM servicii_prestate WHERE consultatie_id = $1
         UNION ALL
         SELECT 'm', round(cantitate * pret_aplicat, 2) FROM prescriptii WHERE consultatie_id = $1 AND eliberat
       )
       SELECT COALESCE(sum(valoare) FILTER (WHERE tip = 's'), 0)::text AS servicii,
              COALESCE(sum(valoare) FILTER (WHERE tip = 'm'), 0)::text AS medicamente,
              COALESCE(sum(valoare), 0)::text AS total,
              COALESCE(sum(valoare), 0) <= 90071992547409.91 AS valid FROM linii`,
        [id],
      );
    if (!totals.valid)
      throw validationError({ cantitate: 'Totalul depășește precizia numerică acceptată.' });
    const amount = (type: 'servicii' | 'medicamente', lineId: number) =>
      toNumber(amounts.find((line) => line.tip === type && line.id === lineId)!.valoare);
    return {
      id: value.id,
      programareId: value.programareId,
      dataOra: value.dataOra.toISOString(),
      greutateKg: value.greutateKg,
      temperatura: value.temperatura,
      anamneza: value.anamneza,
      diagnostic: value.diagnostic,
      recomandari: value.recomandari,
      inchisa: value.inchisa,
      dataInchiderii: value.dataInchiderii?.toISOString() ?? null,
      animal: toAnimalDto(value.animal),
      medic: { id: value.medic.id, nume: value.medic.nume, prenume: value.medic.prenume },
      servicii: servicii.map((line): ServiciuPrestatDto => ({
        id: line.id,
        serviciuId: line.serviciuId,
        denumire: line.serviciu.denumire,
        categorie: line.serviciu.categorie,
        cantitate: line.cantitate,
        pretAplicat: line.pretAplicat,
        valoare: amount('servicii', line.id),
      })),
      prescriptii: prescriptii.map((line): PrescriptieDto => ({
        id: line.id,
        medicamentId: line.medicamentId,
        denumire: line.medicament.denumire,
        unitateMasura: line.medicament.unitateMasura,
        cantitate: line.cantitate,
        doza: line.doza,
        durataZile: line.durataZile,
        instructiuni: line.instructiuni,
        eliberat: line.eliberat,
        pretAplicat: line.pretAplicat,
        valoare: amount('medicamente', line.id),
      })),
      vaccinari: vaccinari.map(toVaccinareDto),
      totaluri: {
        servicii: toNumber(totals.servicii),
        medicamente: toNumber(totals.medicamente),
        total: toNumber(totals.total),
      },
      facturaActiva: this.factura(value),
      poateModifica:
        !value.inchisa &&
        (user.rol === Rol.ADMIN || (user.rol === Rol.MEDIC && user.medicId === value.medicId)),
    };
  }

  create(dto: CreateConsultatieDto, user: UtilizatorDto) {
    if (user.rol !== Rol.ADMIN && user.rol !== Rol.MEDIC)
      throw new ForbiddenException('Puteți modifica doar consultațiile proprii.');
    if (dto.programareId !== undefined && (dto.animalId !== undefined || dto.medicId !== undefined))
      throw validationError({
        programareId: 'Trimiteți programarea sau animalul și medicul, nu ambele variante.',
      });
    return this.dataSource.transaction(async (manager) => {
      let animalId: number;
      let medicId: number;
      if (dto.programareId !== undefined) {
        const appointments = manager.getRepository(Programare);
        const snapshot = await appointments.findOneBy({ id: dto.programareId });
        if (!snapshot) throw new NotFoundException('Programarea nu a fost găsită.');
        await lockPatientContext(manager, snapshot.animalId, [snapshot.medicId]);
        const programare = await appointments.findOne({
          where: { id: snapshot.id },
          lock: { mode: 'pessimistic_write' },
        });
        if (!programare) throw new NotFoundException('Programarea nu a fost găsită.');
        if (user.rol === Rol.MEDIC && user.medicId !== programare.medicId)
          throw new ForbiddenException('Puteți modifica doar consultațiile proprii.');
        if (programare.animalId !== snapshot.animalId || programare.medicId !== snapshot.medicId)
          throw new ConflictException(
            'Asocierile programării s-au schimbat între timp. Reîncărcați datele și încercați din nou.',
          );
        if (await manager.getRepository(Consultatie).existsBy({ programareId: programare.id }))
          throw new ConflictException(DUPLICATE);
        if (
          programare.status !== StatusProgramare.PROGRAMATA ||
          toClinicDate(programare.dataOra) > todayInClinic()
        )
          throw new ConflictException(PROGRAMARE);
        animalId = programare.animalId;
        medicId = programare.medicId;
        programare.status = StatusProgramare.EFECTUATA;
        await appointments.save(programare);
      } else {
        if (dto.animalId === undefined)
          throw validationError({ animalId: 'Animalul este obligatoriu.' });
        const selectedMedic = user.rol === Rol.MEDIC ? user.medicId : dto.medicId;
        if (selectedMedic === undefined || selectedMedic === null)
          throw validationError({ medicId: 'Medicul este obligatoriu.' });
        const context = await lockPatientContext(manager, dto.animalId, [selectedMedic]);
        if (
          !context.animal.activ ||
          !context.owner.activ ||
          !context.medics.get(selectedMedic)!.activ
        )
          throw new BadRequestException('Animalul sau medicul selectat este inactiv.');
        animalId = dto.animalId;
        medicId = selectedMedic;
      }
      const repository = manager.getRepository(Consultatie);
      const value = await repository.save(
        repository.create({
          programareId: dto.programareId ?? null,
          animalId,
          medicId,
        }),
      );
      return this.findOne(value.id, user, manager);
    });
  }

  private mutate(
    id: number,
    user: UtilizatorDto,
    action: (manager: EntityManager, value: Consultatie) => Promise<void>,
    allowClosed = false,
  ) {
    return this.dataSource.transaction(async (manager) => {
      const value = await lockConsultatie(manager, id, user, allowClosed);
      await action(manager, value);
      return this.findOne(id, user, manager);
    });
  }

  update(id: number, dto: UpdateConsultatieDto, user: UtilizatorDto) {
    return this.mutate(id, user, async (manager, value) => {
      Object.assign(value, dto);
      await manager.getRepository(Consultatie).save(value);
    });
  }

  close(id: number, user: UtilizatorDto) {
    return this.mutate(id, user, async (manager, value) => {
      if (
        !value.diagnostic?.trim() ||
        !(await manager.getRepository(ServiciuPrestat).existsBy({ consultatieId: id }))
      )
        throw new BadRequestException(
          'Completați diagnosticul și adăugați cel puțin un serviciu înainte de închidere.',
        );
      value.inchisa = true;
      value.dataInchiderii = new Date();
      await manager.getRepository(Consultatie).save(value);
    });
  }

  reopen(id: number, user: UtilizatorDto) {
    return this.mutate(
      id,
      user,
      async (manager, value) => {
        if (
          await manager
            .getRepository(Factura)
            .createQueryBuilder('f')
            .where('f.consultatieId = :id', { id })
            .andWhere("f.status IN ('emisa', 'platita')")
            .getExists()
        )
          throw new ConflictException(
            'Consultația are o factură activă. Factura trebuie anulată înainte de redeschidere.',
          );
        value.inchisa = false;
        value.dataInchiderii = null;
        await manager.getRepository(Consultatie).save(value);
      },
      true,
    );
  }

  addServiciu(id: number, dto: AddServiciuDto, user: UtilizatorDto) {
    return this.mutate(id, user, async (manager) => {
      const repository = manager.getRepository(ServiciuPrestat);
      if (await repository.existsBy({ consultatieId: id, serviciuId: dto.serviciuId }))
        throw new ConflictException('Serviciul este deja adăugat; modificați cantitatea.');
      const serviciu = await manager.getRepository(Serviciu).findOne({
        where: { id: dto.serviciuId },
        lock: { mode: 'pessimistic_read' },
      });
      if (!serviciu) throw new BadRequestException('Serviciul selectat nu există.');
      if (!serviciu.activ) throw new BadRequestException(INACTIVE_CATALOG);
      await repository.save(
        repository.create({
          consultatieId: id,
          serviciuId: serviciu.id,
          cantitate: dto.cantitate ?? 1,
          pretAplicat: serviciu.pret,
        }),
      );
    });
  }

  updateServiciu(id: number, lineId: number, dto: UpdateServiciuPrestatDto, user: UtilizatorDto) {
    return this.mutate(id, user, async (manager) => {
      const repository = manager.getRepository(ServiciuPrestat);
      const line = await repository.findOne({
        where: { id: lineId, consultatieId: id },
        lock: { mode: 'pessimistic_write' },
      });
      if (!line) throw new NotFoundException('Serviciul prestat nu a fost găsit.');
      line.cantitate = dto.cantitate;
      await repository.save(line);
    });
  }

  removeServiciu(id: number, lineId: number, user: UtilizatorDto) {
    return this.mutate(id, user, async (manager) => {
      const result = await manager
        .getRepository(ServiciuPrestat)
        .delete({ id: lineId, consultatieId: id });
      if (result.affected !== 1) throw new NotFoundException('Serviciul prestat nu a fost găsit.');
    });
  }

  addPrescriptie(id: number, dto: AddPrescriptieDto, user: UtilizatorDto) {
    return this.mutate(id, user, async (manager) => {
      const medicament = await lockMedicament(manager, dto.medicamentId);
      if (medicament.esteVaccin)
        throw new BadRequestException('Vaccinurile se înregistrează în secțiunea Vaccinări.');
      if (dto.eliberat) await decreaseStock(manager, medicament, dto.cantitate);
      const repository = manager.getRepository(Prescriptie);
      await repository.save(
        repository.create({
          consultatieId: id,
          ...dto,
          durataZile: dto.durataZile ?? null,
          instructiuni: dto.instructiuni ?? null,
          pretAplicat: medicament.pretUnitar,
        }),
      );
    });
  }

  updatePrescriptie(id: number, lineId: number, dto: UpdatePrescriptieDto, user: UtilizatorDto) {
    return this.mutate(id, user, async (manager) => {
      const repository = manager.getRepository(Prescriptie);
      const line = await repository.findOne({
        where: { id: lineId, consultatieId: id },
        lock: { mode: 'pessimistic_write' },
      });
      if (!line) throw new NotFoundException('Prescripția nu a fost găsită.');
      Object.assign(line, dto);
      await repository.save(line);
    });
  }

  removePrescriptie(id: number, lineId: number, user: UtilizatorDto) {
    return this.mutate(id, user, async (manager) => {
      const repository = manager.getRepository(Prescriptie);
      const line = await repository.findOne({
        where: { id: lineId, consultatieId: id },
        lock: { mode: 'pessimistic_write' },
      });
      if (!line) throw new NotFoundException('Prescripția nu a fost găsită.');
      if (line.eliberat) await restoreStock(manager, line.medicamentId, line.cantitate);
      await repository.delete({ id: line.id });
    });
  }

  addVaccinare(id: number, dto: AddVaccinareDto, user: UtilizatorDto) {
    return this.mutate(id, user, async (manager, value) => {
      const administered = toClinicDate(value.dataOra);
      validateRapel(administered, dto.dataRapel);
      // Patient before medicine, like external vaccinations: the INSERT needs a FK lock on the animal.
      await lockPatientContext(manager, value.animalId, []);
      const medicament = await lockMedicament(manager, dto.medicamentId);
      assertVaccin(medicament);
      await decreaseStock(manager, medicament, 1);
      const repository = manager.getRepository(Vaccinare);
      await repository.save(
        repository.create({
          ...dto,
          consultatieId: id,
          animalId: value.animalId,
          dataAdministrarii: administered,
          dataRapel: dto.dataRapel ?? null,
          serieLot: dto.serieLot ?? null,
          observatii: dto.observatii ?? null,
        }),
      );
    });
  }

  removeVaccinare(id: number, vaccinationId: number, user: UtilizatorDto) {
    return this.mutate(id, user, async (manager) => {
      const repository = manager.getRepository(Vaccinare);
      const line = await repository.findOne({
        where: { id: vaccinationId, consultatieId: id },
        lock: { mode: 'pessimistic_write' },
      });
      if (!line) throw new NotFoundException('Vaccinarea nu a fost găsită.');
      await restoreStock(manager, line.medicamentId, 1);
      await repository.delete({ id: line.id });
    });
  }
}
