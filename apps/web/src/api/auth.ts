import type { UtilizatorDto } from '@vetcare/shared';
import { api } from './client';

export const login = async (email: string, parola: string) =>
  (
    await api.post<{ accessToken: string; utilizator: UtilizatorDto }>('/auth/login', {
      email: email.trim().toLowerCase(),
      parola,
    })
  ).data;
export const getMe = async () => (await api.get<UtilizatorDto>('/auth/me')).data;
export const changePassword = async (body: { parolaCurenta: string; parolaNoua: string }) => {
  await api.post('/auth/schimba-parola', body);
};
