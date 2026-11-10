import { AxiosError, AxiosHeaders, type AxiosResponse } from 'axios';
import { describe, expect, it, vi } from 'vitest';
import type { ApiErrorDto } from '@vetcare/shared';
import {
  applyFormErrors,
  getErrorMessage,
  isClientError,
  NETWORK_ERROR,
  UNEXPECTED_ERROR,
} from './errors';
import { notifications } from '@mantine/notifications';

vi.mock('@mantine/notifications', () => ({ notifications: { show: vi.fn() } }));
function apiError(status: number, data: ApiErrorDto) {
  const config = { headers: new AxiosHeaders() };
  const response: AxiosResponse<ApiErrorDto> = {
    config,
    data,
    status,
    statusText: '',
    headers: new AxiosHeaders(),
  };
  return new AxiosError('Request failed', undefined, config, undefined, response);
}
describe('Erori API', () => {
  it('păstrează exact mesajul API', () => {
    const error = apiError(409, {
      statusCode: 409,
      message: 'Există deja un cont cu acest email.',
      error: 'Conflict',
    });
    expect(getErrorMessage(error)).toBe('Există deja un cont cu acest email.');
    expect(isClientError(error)).toBe(true);
  });
  it('diferențiază erorile de rețea și cele neașteptate', () => {
    expect(getErrorMessage(new AxiosError('Network Error'))).toBe(NETWORK_ERROR);
    expect(getErrorMessage(new Error('private details'))).toBe(UNEXPECTED_ERROR);
    expect(getErrorMessage(null)).toBe(UNEXPECTED_ERROR);
  });
  it('aplică erorile 400 pe câmpuri și afișează notificarea', () => {
    const form = { setErrors: vi.fn() };
    const error = apiError(400, {
      statusCode: 400,
      message: 'Datele trimise nu sunt valide.',
      error: 'Bad Request',
      errors: { email: 'Adresa de email nu este validă.' },
    });
    applyFormErrors(form, error);
    expect(form.setErrors).toHaveBeenCalledWith({ email: 'Adresa de email nu este validă.' });
    expect(notifications.show).toHaveBeenCalledWith(
      expect.objectContaining({ color: 'red', message: 'Datele trimise nu sunt valide.' }),
    );
  });
  it('nu aplică erori de câmp pentru alt status și permite retry doar non-4xx', () => {
    const form = { setErrors: vi.fn() };
    const error = apiError(500, {
      statusCode: 500,
      message: 'Eroare internă.',
      error: 'Internal Server Error',
    });
    applyFormErrors(form, error);
    expect(form.setErrors).not.toHaveBeenCalled();
    expect(isClientError(error)).toBe(false);
    expect(isClientError(new AxiosError('Network Error'))).toBe(false);
    expect(
      isClientError(
        apiError(401, { statusCode: 401, message: 'Neautentificat.', error: 'Unauthorized' }),
      ),
    ).toBe(true);
  });
});
