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

export type StareRapel = 'fara' | 'efectuat' | 'restant' | 'curand' | 'valabil';

export interface PerioadaRaportDto {
  de: string;
  pana: string;
}

export interface FisaPacientDto {
  animal: AnimalDto;
  proprietar: ProprietarDto;
  sumar: {
    nrConsultatii: number;
    ultimaConsultatie: string | null;
    ultimaGreutateKg: number | null;
    urmatorulRapel: { vaccin: string; dataRapel: string } | null;
    nrProgramariViitoare: number;
  };
  consultatii: Array<{
    id: number;
    dataOra: string;
    medic: string;
    inchisa: boolean;
    greutateKg: number | null;
    temperatura: number | null;
    anamneza: string | null;
    diagnostic: string | null;
    recomandari: string | null;
    servicii: string | null;
    prescriptii: Array<{
      medicament: string;
      cantitate: number;
      unitate: string;
      doza: string;
      durataZile: number | null;
      instructiuni: string | null;
      eliberat: boolean;
    }>;
  }>;
  vaccinari: Array<{
    id: number;
    vaccin: string;
    dataAdministrarii: string;
    dataRapel: string | null;
    serieLot: string | null;
    observatii: string | null;
    externa: boolean;
    stareRapel: StareRapel;
  }>;
  evolutieGreutate: Array<{ data: string; greutateKg: number }>;
  programariViitoare: ProgramareDto[];
}

export interface RapelDto {
  vaccinareId: number;
  animalId: number;
  animalNume: string;
  specieId: number;
  specie: string;
  proprietarId: number;
  proprietar: string;
  telefon: string;
  email: string | null;
  medicamentId: number;
  vaccin: string;
  dataAdministrarii: string;
  dataRapel: string;
  /** Negativ = restant. */
  zileRamase: number;
  /** Animalul are deja o programare viitoare. */
  areProgramare: boolean;
}

export interface RapeluriDto {
  items: RapelDto[];
  sumar: { total: number; restante: number; urmatoarele7Zile: number; faraProgramare: number };
}

export interface IncasariDto {
  perioada: PerioadaRaportDto;
  sumar: {
    totalIncasat: number;
    nrFacturi: number;
    valoareMedie: number;
    totalPerioadaAnterioara: number;
    variatiePct: number | null;
  };
  /** `luna` = „YYYY-MM”; toate lunile perioadei, inclusiv cele fără încasări. */
  peLuni: Array<{ luna: string; total: number; nrFacturi: number }>;
  peMedici: Array<{
    medicId: number;
    medic: string;
    total: number;
    nrFacturi: number;
    procent: number;
  }>;
  peCategorii: Array<{
    categorie: CategorieServiciu | 'medicamente';
    total: number;
    procent: number;
  }>;
  peMetode: Array<{ metodaPlata: MetodaPlata; total: number; nrFacturi: number }>;
}

export interface OcupareDto {
  perioada: PerioadaRaportDto;
  /** Zilele luni–vineri din perioadă. */
  zileLucratoare: number;
  medici: Array<{
    medicId: number;
    medic: string;
    total: number;
    efectuate: number;
    programate: number;
    anulate: number;
    neprezentari: number;
    minuteOcupate: number;
    rataAnularePct: number | null;
    rataNeprezentarePct: number | null;
    gradOcuparePct: number | null;
  }>;
  /** `saptamana` = data zilei de luni. */
  peSaptamani: Array<{
    saptamana: string;
    medicId: number;
    medic: string;
    total: number;
    efectuate: number;
    anulate: number;
  }>;
  /** 1 = luni … 5 = vineri. */
  peZileSaptamana: Array<{ ziSaptamana: number; total: number }>;
}

export interface StocRaportDto {
  perioada: PerioadaRaportDto;
  sumar: {
    critic: number;
    atentie: number;
    ok: number;
    valoareStoc: number;
    valoareConsum: number;
  };
  items: Array<{
    medicamentId: number;
    denumire: string;
    forma: string | null;
    unitateMasura: string;
    esteVaccin: boolean;
    pretUnitar: number;
    stocCurent: number;
    stocMinim: number;
    stareStoc: StareStoc;
    consumPerioada: number;
    consumMediuZi: number;
    zileAcoperire: number | null;
    valoareStoc: number;
    valoareConsum: number;
    necesarComanda: number;
  }>;
}

export interface SpeciiRaportDto {
  perioada: PerioadaRaportDto;
  totalConsultatii: number;
  specii: Array<{
    specieId: number;
    specie: string;
    pacientiActivi: number;
    consultatii: number;
    pacientiConsultati: number;
    venit: number;
    venitMediuConsultatie: number | null;
  }>;
  /** Cel mult 5 servicii per specie. */
  topServicii: Array<{ specieId: number; specie: string; serviciu: string; nr: number }>;
}

export interface ApiErrorDto {
  statusCode: number;
  message: string;
  error: string;
  errors?: Record<string, string>;
}
