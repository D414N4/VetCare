import { AxiosError, AxiosHeaders, type AxiosResponse } from 'axios';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { ApiErrorDto, UtilizatorDto } from '@vetcare/shared';
import { getMe } from '../api/auth';
import { api } from '../api/client';
import { restoreSession } from './restore-session';
import { TOKEN_KEY, USER_KEY } from './session';

vi.mock('../api/auth', () => ({ getMe: vi.fn() }));

function requestError(status: number) {
  const config = { headers: new AxiosHeaders() };
  const response: AxiosResponse<ApiErrorDto> = {
    config,
    status,
    statusText: '',
    headers: new AxiosHeaders(),
    data: {
      statusCode: status,
      message: status === 403 ? 'Contul este dezactivat.' : 'Eroare internă.',
      error: status === 403 ? 'Forbidden' : 'Internal Server Error',
    },
  };
  return new AxiosError('Request failed', undefined, config, undefined, response);
}

describe('Restaurarea sesiunii', () => {
  const stored = new Map<string, string>();
  beforeEach(() => {
    stored.set(TOKEN_KEY, 'token');
    stored.set(USER_KEY, '{"id":1}');
    vi.stubGlobal('localStorage', {
      getItem: (key: string) => stored.get(key) ?? null,
      setItem: (key: string, value: string) => stored.set(key, value),
      removeItem: (key: string) => stored.delete(key),
    });
  });
  afterEach(() => {
    stored.clear();
    vi.unstubAllGlobals();
    vi.clearAllMocks();
  });

  it('BR-63: un 403 la /auth/me șterge sesiunea și revine anonim, fără eroare blocantă la login', async () => {
    vi.mocked(getMe).mockRejectedValueOnce(requestError(403));

    await expect(restoreSession()).resolves.toBeNull();
    expect(stored.has(TOKEN_KEY)).toBe(false);
    expect(stored.has(USER_KEY)).toBe(false);
  });

  it.each([requestError(500), new AxiosError('Network Error')])(
    'păstrează sesiunea și propagă eroarea tranzitorie pentru reîncercare: %s',
    async (error) => {
      vi.mocked(getMe).mockRejectedValueOnce(error);

      await expect(restoreSession()).rejects.toBe(error);
      expect(stored.get(TOKEN_KEY)).toBe('token');
      expect(stored.has(USER_KEY)).toBe(true);
    },
  );

  it('BR-63: o restaurare reușită păstrează utilizatorul și tokenul', async () => {
    const user: UtilizatorDto = {
      id: 1,
      email: 'admin@vetcare.ro',
      numeComplet: 'Administrator',
      rol: 'admin',
      medicId: null,
      medic: null,
      activ: true,
      creatLa: '2026-11-10T00:00:00Z',
    };
    vi.mocked(getMe).mockResolvedValueOnce(user);

    await expect(restoreSession()).resolves.toBe(user);
    expect(stored.get(TOKEN_KEY)).toBe('token');
  });

  it('nu șterge sesiunea la 403 de rol pe altă resursă', async () => {
    const error = requestError(403);

    await expect(api.get('/utilizatori', { adapter: () => Promise.reject(error) })).rejects.toBe(
      error,
    );
    expect(stored.get(TOKEN_KEY)).toBe('token');
    expect(stored.has(USER_KEY)).toBe(true);
  });
});
