import type { UtilizatorDto } from '@vetcare/shared';

export const TOKEN_KEY = 'vetcare.token';
export const USER_KEY = 'vetcare.user';
export const SESSION_EXPIRED_EVENT = 'vetcare:session-expired';
export const BEFORE_LOGOUT_EVENT = 'vetcare:before-logout';
export function saveSession(token: string, user: UtilizatorDto) {
  localStorage.setItem(TOKEN_KEY, token);
  localStorage.setItem(USER_KEY, JSON.stringify(user));
}
export function clearSession() {
  localStorage.removeItem(TOKEN_KEY);
  localStorage.removeItem(USER_KEY);
}
export function safeRedirect(value: string | null): string {
  if (!value || !value.startsWith('/') || value.startsWith('//') || /[\\\u0000-\u001f]/.test(value))
    return '/';
  try {
    const url = new URL(value, 'https://vetcare.invalid');
    const decodedPath = decodeURIComponent(url.pathname);
    if (
      url.origin !== 'https://vetcare.invalid' ||
      /^\/login\/?$/i.test(decodedPath) ||
      decodedPath.startsWith('//') ||
      /[\\\u0000-\u001f]/.test(decodedPath)
    )
      return '/';
    return url.pathname + url.search + url.hash;
  } catch {
    return '/';
  }
}
