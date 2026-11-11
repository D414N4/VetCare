import { Injectable, NotFoundException } from '@nestjs/common';
import { InjectDataSource } from '@nestjs/typeorm';
import { DataSource } from 'typeorm';
import type { FisaPacientDto, StareRapel, UtilizatorDto } from '@vetcare/shared';
import { fileNamePart } from '../../common/content-disposition';
import { toNumber } from '../../common/numeric';
import { todayInClinic } from '../../common/time';
import { Animal } from '../animale/animal.entity';
import { toAnimalDto } from '../animale/animal.mapper';
import { PdfService } from '../pdf/pdf.service';
import { fisaPacientContent } from '../pdf/templates/fisa-pacient';
import { ProgramariService } from '../programari/programari.service';
import { toProprietarDto } from '../proprietari/proprietar.mapper';
import {
  FISA_CONSULTATII_SQL,
  FISA_GREUTATE_SQL,
  FISA_VACCINARI_SQL,
} from './sql/fisa-pacient.sql';

type Consultatie = FisaPacientDto['consultatii'][number];
type Vaccinare = FisaPacientDto['vaccinari'][number];

interface ConsultatieRow {
  id: number;
  data_ora: Date;
  medic: string;
  inchisa: boolean;
  diagnostic: string | null;
  greutate_kg: string | null;
  temperatura: string | null;
  anamneza: string | null;
  recomandari: string | null;
  servicii: string | null;
  prescriptii: Consultatie['prescriptii'];
}

interface VaccinareRow {
  id: number;
  vaccin: string;
  data_administrarii: string;
  data_rapel: string | null;
  serie_lot: string | null;
  observatii: string | null;
  externa: boolean;
  stare_rapel: StareRapel;
}

interface GreutateRow {
  data: string;
  greutate_kg: string;
}

const RAPEL_URMATOR: StareRapel[] = ['restant', 'curand', 'valabil'];
const optionalNumber = (value: string | null) => (value === null ? null : toNumber(value));

/** R1: următorul rapel = prima vaccinare restantă / curândă / valabilă după data rapelului. */
export function nextBooster(vaccinari: Vaccinare[]): FisaPacientDto['sumar']['urmatorulRapel'] {
  const next = vaccinari
    .filter(
      (value): value is Vaccinare & { dataRapel: string } =>
        value.dataRapel !== null && RAPEL_URMATOR.includes(value.stareRapel),
    )
    .sort((a, b) => a.dataRapel.localeCompare(b.dataRapel) || a.id - b.id)[0];
  return next ? { vaccin: next.vaccin, dataRapel: next.dataRapel } : null;
}

@Injectable()
export class FisaPacientService {
  constructor(
    @InjectDataSource() private readonly dataSource: DataSource,
    private readonly programari: ProgramariService,
    private readonly pdf: PdfService,
  ) {}

  async fisa(animalId: number, user: UtilizatorDto): Promise<FisaPacientDto> {
    const repository = this.dataSource.getRepository(Animal);
    const animal = await repository.findOne({
      where: { id: animalId },
      relations: { specie: true, proprietar: true },
    });
    if (!animal) throw new NotFoundException('Animalul nu a fost găsit.');
    const [nrAnimale, consultatiiRows, vaccinariRows, greutateRows, programariViitoare] =
      await Promise.all([
        repository.countBy({ proprietarId: animal.proprietarId }),
        this.dataSource.query<ConsultatieRow[]>(FISA_CONSULTATII_SQL, [animalId]),
        this.dataSource.query<VaccinareRow[]>(FISA_VACCINARI_SQL, [animalId]),
        this.dataSource.query<GreutateRow[]>(FISA_GREUTATE_SQL, [animalId]),
        this.programari.upcomingForAnimal(animalId, user),
      ]);
    const consultatii = consultatiiRows.map((row): Consultatie => ({
      id: row.id,
      dataOra: row.data_ora.toISOString(),
      medic: row.medic,
      inchisa: row.inchisa,
      greutateKg: optionalNumber(row.greutate_kg),
      temperatura: optionalNumber(row.temperatura),
      anamneza: row.anamneza,
      diagnostic: row.diagnostic,
      recomandari: row.recomandari,
      servicii: row.servicii,
      prescriptii: row.prescriptii.map((value) => ({
        ...value,
        cantitate: toNumber(value.cantitate),
      })),
    }));
    const vaccinari = vaccinariRows.map((row): Vaccinare => ({
      id: row.id,
      vaccin: row.vaccin,
      dataAdministrarii: row.data_administrarii,
      dataRapel: row.data_rapel,
      serieLot: row.serie_lot,
      observatii: row.observatii,
      externa: row.externa,
      stareRapel: row.stare_rapel,
    }));
    const evolutieGreutate = greutateRows.map((row) => ({
      data: row.data,
      greutateKg: toNumber(row.greutate_kg),
    }));
    return {
      animal: toAnimalDto(animal),
      proprietar: toProprietarDto(animal.proprietar, nrAnimale),
      sumar: {
        nrConsultatii: consultatii.length,
        ultimaConsultatie: consultatii[0]?.dataOra ?? null,
        ultimaGreutateKg: evolutieGreutate.at(-1)?.greutateKg ?? null,
        urmatorulRapel: nextBooster(vaccinari),
        nrProgramariViitoare: programariViitoare.length,
      },
      consultatii,
      vaccinari,
      evolutieGreutate,
      programariViitoare,
    };
  }

  async pdfDocument(
    animalId: number,
    user: UtilizatorDto,
  ): Promise<{ filename: string; content: Buffer }> {
    const fisa = await this.fisa(animalId, user);
    const today = todayInClinic();
    const definition = this.pdf.definition(
      fisaPacientContent(fisa, today),
      user.numeComplet,
      `Fișa pacientului ${fisa.animal.nume}`,
    );
    return {
      filename: `Fisa-${fileNamePart(fisa.animal.nume, 'Pacient')}-${today}.pdf`,
      content: await this.pdf.render(definition),
    };
  }
}
