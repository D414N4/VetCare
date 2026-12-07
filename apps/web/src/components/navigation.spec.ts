import { describe, expect, it } from 'vitest';
import { pages } from '../pages';
import { navigation } from './navigation';

describe('Meniul pe roluri', () => {
  it('are o pagină implementată pentru fiecare intrare din meniu', () => {
    expect(navigation.map((item) => item.path).sort()).toEqual(Object.keys(pages).sort());
  });
  it('oferă administratorului toate intrările și păstrează grupurile specificate', () => {
    expect(navigation.every((item) => item.roles.includes('admin'))).toBe(true);
    expect([...new Set(navigation.map((item) => item.group))]).toEqual([
      '',
      'Activitate',
      'Evidență',
      'Nomenclatoare',
      'Rapoarte',
      'Administrare',
    ]);
  });
  it('nu expune recepției administrarea sau rapoartele restricționate', () => {
    const paths = navigation
      .filter((item) => item.roles.includes('receptie'))
      .map((item) => item.path);
    for (const path of [
      '/administrare/utilizatori',
      '/administrare/specii',
      '/rapoarte/incasari',
      '/rapoarte/ocupare',
      '/rapoarte/specii',
    ]) {
      expect(paths).not.toContain(path);
    }
    expect(paths).toContain('/rapoarte/stoc');
  });
  it('oferă medicului statisticile pe specii, fără administrare sau rapoarte financiare', () => {
    const paths = navigation
      .filter((item) => item.roles.includes('medic'))
      .map((item) => item.path);
    expect(paths).toContain('/rapoarte/specii');
    expect(paths).not.toContain('/rapoarte/incasari');
    expect(paths).not.toContain('/administrare/utilizatori');
  });
});
