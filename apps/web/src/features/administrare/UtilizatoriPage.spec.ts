import { describe, expect, it } from 'vitest';
import { readUtilizatoriParams } from './UtilizatoriPage';

describe('Starea listei utilizatorilor în URL', () => {
  it('restabilește căutarea, filtrele, sortarea și paginarea', () => {
    expect(
      readUtilizatoriParams(
        new URLSearchParams(
          'search=Ana&rol=medic&activ=toate&page=3&pageSize=50&sort=email&order=desc',
        ),
      ),
    ).toEqual({
      search: 'Ana',
      rol: 'medic',
      activ: 'toate',
      page: 3,
      pageSize: 50,
      sort: 'email',
      order: 'desc',
    });
  });
  it('validează parametrii neacceptați înainte de cererea API', () => {
    expect(
      readUtilizatoriParams(
        new URLSearchParams('rol=invalid&activ=x&page=-1&pageSize=999&sort=parola&order=invalid'),
      ),
    ).toEqual({
      search: '',
      activ: 'true',
      page: 1,
      pageSize: 20,
      sort: 'numeComplet',
      order: 'asc',
    });
  });
});
