import type { Rol, StatusFactura } from './enums';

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

export interface ApiErrorDto {
  statusCode: number;
  message: string;
  error: string;
  errors?: Record<string, string>;
}
