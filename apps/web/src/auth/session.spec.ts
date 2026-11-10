import { describe, expect, it } from 'vitest';
import { safeRedirect } from './session';

describe('Redirecționare după autentificare', () => {
  it('păstrează ruta internă, filtrele și fragmentul', () => {
    expect(safeRedirect('/administrare/utilizatori?page=2#lista')).toBe(
      '/administrare/utilizatori?page=2#lista',
    );
  });
  it.each([
    null,
    '',
    'https://evil.example',
    '//evil.example',
    '/\\evil.example',
    '/login',
    '/LOGIN',
    '/lo%67in',
    '/%2f%2fevil.example',
    '/\n/evil.example',
    'javascript:alert(1)',
  ])('refuză redirectul %s', (value) => {
    expect(safeRedirect(value)).toBe('/');
  });
});
