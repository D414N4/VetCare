import type {
  CategorieServiciu,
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

export interface ApiErrorDto {
  statusCode: number;
  message: string;
  error: string;
  errors?: Record<string, string>;
}
