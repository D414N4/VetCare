import type {
  CategorieServiciu,
  MetodaPlata,
  Rol,
  Sex,
  StareStoc,
  StatusFactura,
  StatusProgramare,
} from './enums';

export const ROL_LABELS: Record<Rol, string> = {
  admin: 'Administrator',
  receptie: 'Recepție',
  medic: 'Medic',
};
export const STATUS_PROGRAMARE_LABELS: Record<StatusProgramare, string> = {
  programata: 'Programată',
  efectuata: 'Efectuată',
  anulata: 'Anulată',
  neprezentat: 'Neprezentat',
};
export const STATUS_FACTURA_LABELS: Record<StatusFactura, string> = {
  emisa: 'Emisă',
  platita: 'Plătită',
  anulata: 'Anulată',
};
export const METODA_PLATA_LABELS: Record<MetodaPlata, string> = {
  numerar: 'Numerar',
  card: 'Card',
  transfer: 'Transfer bancar',
};
export const CATEGORIE_SERVICIU_LABELS: Record<CategorieServiciu, string> = {
  consultatie: 'Consultații',
  vaccinare: 'Vaccinări',
  chirurgie: 'Chirurgie',
  analize: 'Analize de laborator',
  imagistica: 'Imagistică',
  stomatologie: 'Stomatologie',
  ingrijire: 'Îngrijire',
  altele: 'Altele',
};
export const CATEGORIE_VENIT_LABELS = {
  ...CATEGORIE_SERVICIU_LABELS,
  medicamente: 'Medicamente',
} as const;
export const SEX_LABELS: Record<Sex, string> = { M: 'Mascul', F: 'Femelă' };
export const STARE_STOC_LABELS: Record<StareStoc, string> = {
  critic: 'Critic',
  atentie: 'Atenție',
  ok: 'Suficient',
};
