import axios from 'axios';
import type { ApiErrorDto } from '@vetcare/shared';
import { notifications } from '@mantine/notifications';

export const UNEXPECTED_ERROR = 'A apărut o eroare neașteptată. Încercați din nou.';
export const NETWORK_ERROR = 'Serverul nu răspunde. Verificați conexiunea.';

export function isClientError(error: unknown) {
  return (
    axios.isAxiosError(error) &&
    !!error.response &&
    error.response.status >= 400 &&
    error.response.status < 500
  );
}
export function getErrorMessage(error: unknown): string {
  if (axios.isAxiosError<Partial<ApiErrorDto>>(error)) {
    if (!error.response) return NETWORK_ERROR;
    if (typeof error.response.data?.message === 'string') return error.response.data.message;
  }
  return UNEXPECTED_ERROR;
}
export function notifyError(error: unknown) {
  notifications.show({ color: 'red', title: 'Eroare', message: getErrorMessage(error) });
}
export function applyFormErrors(
  form: { setErrors: (errors: Record<string, string>) => void },
  error: unknown,
) {
  if (
    axios.isAxiosError<ApiErrorDto>(error) &&
    error.response?.status === 400 &&
    error.response.data.errors
  ) {
    form.setErrors(error.response.data.errors);
  }
  notifyError(error);
}
