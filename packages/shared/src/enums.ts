export const Rol = { ADMIN: 'admin', RECEPTIE: 'receptie', MEDIC: 'medic' } as const;
export type Rol = (typeof Rol)[keyof typeof Rol];
export const StatusProgramare = {
  PROGRAMATA: 'programata',
  EFECTUATA: 'efectuata',
  ANULATA: 'anulata',
  NEPREZENTAT: 'neprezentat',
} as const;
export type StatusProgramare = (typeof StatusProgramare)[keyof typeof StatusProgramare];
export const StatusFactura = { EMISA: 'emisa', PLATITA: 'platita', ANULATA: 'anulata' } as const;
export type StatusFactura = (typeof StatusFactura)[keyof typeof StatusFactura];
export const MetodaPlata = { NUMERAR: 'numerar', CARD: 'card', TRANSFER: 'transfer' } as const;
export type MetodaPlata = (typeof MetodaPlata)[keyof typeof MetodaPlata];
export const CategorieServiciu = {
  CONSULTATIE: 'consultatie',
  VACCINARE: 'vaccinare',
  CHIRURGIE: 'chirurgie',
  ANALIZE: 'analize',
  IMAGISTICA: 'imagistica',
  STOMATOLOGIE: 'stomatologie',
  INGRIJIRE: 'ingrijire',
  ALTELE: 'altele',
} as const;
export type CategorieServiciu = (typeof CategorieServiciu)[keyof typeof CategorieServiciu];
export const Sex = { M: 'M', F: 'F' } as const;
export type Sex = (typeof Sex)[keyof typeof Sex];
export const StareStoc = { CRITIC: 'critic', ATENTIE: 'atentie', OK: 'ok' } as const;
export type StareStoc = (typeof StareStoc)[keyof typeof StareStoc];
