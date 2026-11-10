import type { AppointmentReason, ConsultationReason } from './data/reasons';
import type { SERVICES } from './data/catalogs';

export interface SpecieSeed {
  id: number;
  denumire: string;
}

export interface MedicSeed {
  id: number;
  nume: string;
  prenume: string;
  specializare: string;
  telefon: string;
  email: string;
  activ: boolean;
  creatLa: Date;
}

export interface UtilizatorSeed {
  id: number;
  email: string;
  parolaHash: string;
  numeComplet: string;
  rol: 'admin' | 'receptie' | 'medic';
  medicId: number | null;
  activ: boolean;
  creatLa: Date;
}

export interface ProprietarSeed {
  id: number;
  nume: string;
  prenume: string;
  telefon: string;
  email: string | null;
  adresa: string | null;
  observatii: string | null;
  activ: boolean;
  creatLa: Date;
}

export interface AnimalSeed {
  id: number;
  proprietarId: number;
  specieId: number;
  nume: string;
  rasa: string;
  sex: 'M' | 'F';
  dataNasterii: string;
  culoare: string;
  microcip: string | null;
  sterilizat: boolean;
  activ: boolean;
  observatii: string | null;
  creatLa: Date;
}

export interface ServiciuSeed {
  id: number;
  denumire: string;
  categorie: (typeof SERVICES)[number][1];
  pret: number;
  durataMin: number;
  activ: boolean;
}

export interface MedicamentSeed {
  id: number;
  denumire: string;
  esteVaccin: boolean;
  forma: string;
  unitateMasura: string;
  pretUnitar: number;
  stocMinim: number;
  stocCurent: number;
  activ: boolean;
}

export interface ProgramareSeed {
  id: number;
  animalId: number;
  medicId: number;
  dataOra: Date;
  dataOraSfarsit: Date;
  motiv: AppointmentReason;
  status: 'programata' | 'efectuata' | 'anulata' | 'neprezentat';
  creatDeId: number;
  creatLa: Date;
}

export interface ConsultatieSeed {
  id: number;
  programareId: number | null;
  animalId: number;
  medicId: number;
  dataOra: Date;
  greutateKg: number;
  temperatura: number;
  anamneza: string;
  diagnostic: string;
  recomandari: string;
  inchisa: boolean;
  dataInchiderii: Date | null;
}

export interface ServiciuPrestatSeed {
  id: number;
  consultatieId: number;
  serviciuId: number;
  cantitate: number;
  pretAplicat: number;
}

export interface PrescriptieSeed {
  id: number;
  consultatieId: number;
  medicamentId: number;
  cantitate: number;
  doza: string;
  durataZile: number | null;
  instructiuni: string;
  eliberat: boolean;
  pretAplicat: number;
}

export interface VaccinareSeed {
  id: number;
  animalId: number;
  medicamentId: number;
  consultatieId: number | null;
  dataAdministrarii: string;
  dataRapel: string;
  serieLot: string;
  observatii: string | null;
}

export interface FacturaSeed {
  id: number;
  consultatieId: number;
  numar: string;
  dataEmiterii: Date;
  total: number;
  status: 'emisa' | 'platita' | 'anulata';
  metodaPlata: 'numerar' | 'card' | 'transfer' | null;
  dataPlatii: Date | null;
  motivAnulare: string | null;
}

export interface AppointmentPlan {
  surgeryServiceId?: number;
}

export interface ConsultationPlan extends AppointmentPlan {
  reason: ConsultationReason;
}

export interface SeedData {
  medici: MedicSeed[];
  utilizatori: UtilizatorSeed[];
  proprietari: ProprietarSeed[];
  specii: SpecieSeed[];
  animale: AnimalSeed[];
  servicii: ServiciuSeed[];
  medicamente: MedicamentSeed[];
  programari: ProgramareSeed[];
  consultatii: ConsultatieSeed[];
  serviciiPrestate: ServiciuPrestatSeed[];
  prescriptii: PrescriptieSeed[];
  vaccinari: VaccinareSeed[];
  facturi: FacturaSeed[];
}
