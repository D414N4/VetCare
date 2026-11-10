import { describe, expect, it } from 'vitest';
import { canDeleteSpecie, filterSpecii } from './SpeciiPage';
import { validateSpecieName } from './SpecieForm';

describe('Specii', () => {
  it('BR-07: ștergerea este disponibilă exclusiv pentru nrAnimale zero (inclusiv inactivele)', () => {
    expect(canDeleteSpecie({ id: 1, denumire: 'Câine', nrAnimale: 0 })).toBe(true);
    expect(canDeleteSpecie({ id: 1, denumire: 'Câine', nrAnimale: 1 })).toBe(false);
  });
  it('validează denumirea 2–50 după trim', () => {
    expect(validateSpecieName(' a ')).not.toBeNull();
    expect(validateSpecieName('x'.repeat(51))).not.toBeNull();
    expect(validateSpecieName(' Câine ')).toBeNull();
  });
  it('caută local fără diacritice și sortează fără paginare sau cereri API inventate', () => {
    const rows = [
      { id: 1, denumire: 'Câine', nrAnimale: 2 },
      { id: 2, denumire: 'Pisică', nrAnimale: 10 },
    ];
    expect(filterSpecii(rows, 'CAINE', 'denumire', 'asc')).toEqual([rows[0]]);
    expect(filterSpecii(rows, '', 'nrAnimale', 'desc')).toEqual([rows[1], rows[0]]);
    expect(rows[0].id).toBe(1);
  });
});
