import type {
  CategorieServiciu,
  MetodaPlata,
  Rol,
  Sex,
  StareStoc,
  StatusFactura,
  StatusProgramare,
} from './enums';

export interface Paginated<T> {
  items: T[];
  total: number;
  page: number;
  pageSize: number;
}

export interface ProprietarRef {
  id: number;
  nume: string;
  prenume: string;
  telefon: string;
}

export interface AnimalRef {
  id: number;
  nume: string;
  specie: string;
}
export interface MedicRef {
  id: number;
  nume: string;
  prenume: string;
}
export interface UtilizatorRef {
  id: number;
  numeComplet: string;
}
export interface FacturaRef {
  id: number;
  numar: string;
  status: StatusFactura;
  total: number;
}

export interface UtilizatorDto {
  id: number;
  email: string;
  numeComplet: string;
  rol: Rol;
  medicId: number | null;
  medic: MedicRef | null;
  activ: boolean;
  creatLa: string;
}

export interface SpecieDto {
  id: number;
  denumire: string;
  nrAnimale: number;
}

export interface ProprietarDto {
  id: number;
  nume: string;
  prenume: string;
  telefon: string;
  email: string | null;
  adresa: string | null;
  observatii: string | null;
  activ: boolean;
  creatLa: string;
  nrAnimale: number;
}

export interface ProprietarDetaliuDto extends ProprietarDto {
  animale: AnimalDto[];
}

export interface AnimalDto {
  id: number;
  nume: string;
  specieId: number;
  specie: string;
  rasa: string | null;
  sex: Sex;
  dataNasterii: string | null;
  culoare: string | null;
  microcip: string | null;
  sterilizat: boolean;
  activ: boolean;
  observatii: string | null;
  proprietarId: number;
  proprietar: ProprietarRef;
  creatLa: string;
}

export interface MedicDto {
  id: number;
  nume: string;
  prenume: string;
  specializare: string | null;
  telefon: string | null;
  email: string | null;
  activ: boolean;
  areCont: boolean;
}

export interface ProgramareDto {
  id: number;
  animalId: number;
  animal: AnimalRef;
  proprietar: ProprietarRef;
  medicId: number;
  medic: MedicRef;
  dataOra: string;
  dataOraSfarsit: string;
  durataMin: number;
  motiv: string;
  status: StatusProgramare;
  consultatieId: number | null;
  creatDe: UtilizatorRef | null;
  creatLa: string;
}

export interface ServiciuDto {
  id: number;
  denumire: string;
  categorie: CategorieServiciu;
  pret: number;
  durataMin: number;
  activ: boolean;
}

export interface MedicamentDto {
  id: number;
  denumire: string;
  forma: string | null;
  unitateMasura: string;
  pretUnitar: number;
  stocCurent: number;
  stocMinim: number;
  esteVaccin: boolean;
  activ: boolean;
  stareStoc: StareStoc;
}

export interface ServiciuPrestatDto {
  id: number;
  serviciuId: number;
  denumire: string;
  categorie: CategorieServiciu;
  cantitate: number;
  pretAplicat: number;
  valoare: number;
}

export interface PrescriptieDto {
  id: number;
  medicamentId: number;
  denumire: string;
  unitateMasura: string;
  cantitate: number;
  doza: string;
  durataZile: number | null;
  instructiuni: string | null;
  eliberat: boolean;
  pretAplicat: number;
  valoare: number;
}

export interface VaccinareDto {
  id: number;
  animalId: number;
  animal: AnimalRef;
  proprietar: ProprietarRef;
  medicamentId: number;
  vaccin: string;
  consultatieId: number | null;
  externa: boolean;
  dataAdministrarii: string;
  dataRapel: string | null;
  serieLot: string | null;
  observatii: string | null;
}

export interface ConsultatieListItemDto {
  id: number;
  dataOra: string;
  programareId: number | null;
  animal: AnimalRef;
  proprietar: ProprietarRef;
  medic: MedicRef;
  diagnostic: string | null;
  inchisa: boolean;
  facturaActiva: FacturaRef | null;
}

export interface ConsultatieDto {
  id: number;
  programareId: number | null;
  dataOra: string;
  greutateKg: number | null;
  temperatura: number | null;
  anamneza: string | null;
  diagnostic: string | null;
  recomandari: string | null;
  inchisa: boolean;
  dataInchiderii: string | null;
  animal: AnimalDto;
  medic: MedicRef;
  servicii: ServiciuPrestatDto[];
  prescriptii: PrescriptieDto[];
  vaccinari: VaccinareDto[];
  totaluri: { servicii: number; medicamente: number; total: number };
  facturaActiva: FacturaRef | null;
  poateModifica: boolean;
}

export interface FacturaListItemDto {
  id: number;
  numar: string;
  dataEmiterii: string;
  total: number;
  status: StatusFactura;
  metodaPlata: MetodaPlata | null;
  dataPlatii: string | null;
  consultatieId: number;
  animal: AnimalRef;
  proprietar: ProprietarRef;
  medic: MedicRef;
}

export interface LinieFacturaDto {
  tip: 'serviciu' | 'medicament';
  denumire: string;
  cantitate: number;
  unitate: string;
  pretUnitar: number;
  valoare: number;
}

export interface FacturaDto extends FacturaListItemDto {
  motivAnulare: string | null;
  linii: LinieFacturaDto[];
  consultatie: { id: number; dataOra: string; diagnostic: string | null };
}

export interface FacturiSumarDto {
  totalEmise: number;
  totalPlatite: number;
}

export interface FacturiPageDto extends Paginated<FacturaListItemDto> {
  sumar: FacturiSumarDto;
}

export interface TabloDeBordDto {
  rol: Rol;
  indicatori: {
    programariAzi: number;
    programariRamaseAzi: number;
    consultatiiDeschise: number;
    rapeluri7Zile: number;
    medicamenteCritice: number;
    facturiNeplatite: number;
    totalNeplatit: number;
    incasariLunaCurenta: number | null;
    incasariLunaAnterioara: number | null;
    consultatiiDeFacturat: number;
  };
  programariAzi: ProgramareDto[];
  consultatiiDeschise: ConsultatieListItemDto[];
  incasariUltimele6Luni: Array<{ luna: string; total: number }> | null;
}

export interface ApiErrorDto {
  statusCode: number;
  message: string;
  error: string;
  errors?: Record<string, string>;
}
