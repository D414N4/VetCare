import { describe, expect, it } from 'vitest';
import { theme } from './theme';

describe('Tema VetCare', () => {
  it('folosește identitatea vizuală și raza specificate', () => {
    expect(theme.primaryColor).toBe('teal');
    expect(theme.defaultRadius).toBe('md');
  });
});
