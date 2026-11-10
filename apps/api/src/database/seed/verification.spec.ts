import {
  SEED_LIMITS,
  SEED_VERIFICATION_SQL,
  assertSeedVerification,
  verifySeed,
} from './verification';
import type { SeedVerification } from './verification';

function validSnapshot(): SeedVerification {
  return {
    ...Object.fromEntries(SEED_LIMITS.map((limit) => [limit.metric, limit.min])),
    ziLucratoare: true,
  } as SeedVerification;
}

describe('Verificarea obligatorie docs/SEED.md §9', () => {
  it('acceptă toate limitele inferioare exacte', () => {
    expect(() => assertSeedVerification(validSnapshot())).not.toThrow();
  });

  it.each(SEED_LIMITS)('refuză $metric sub pragul exact', (limit) => {
    const snapshot = validSnapshot();
    snapshot[limit.metric] = limit.min - 1;
    expect(() => assertSeedVerification(snapshot)).toThrow(limit.metric);
  });

  it.each(SEED_LIMITS.filter((limit) => 'max' in limit))(
    'refuză $metric peste pragul exact',
    (limit) => {
      if (!('max' in limit)) {
        throw new Error('Lipsă prag superior.');
      }
      const snapshot = validSnapshot();
      snapshot[limit.metric] = limit.max;
      expect(() => assertSeedVerification(snapshot)).not.toThrow();
      snapshot[limit.metric]++;
      expect(() => assertSeedVerification(snapshot)).toThrow(limit.metric);
    },
  );

  it('în weekend relaxează exclusiv programările și consultațiile deschise de azi', () => {
    const snapshot = validSnapshot();
    snapshot.ziLucratoare = false;
    snapshot.programariAzi = 0;
    snapshot.consultatiiDeschise = 0;
    expect(() => assertSeedVerification(snapshot)).not.toThrow();
    snapshot.rapeluriViitoare = 24;
    expect(() => assertSeedVerification(snapshot)).toThrow('rapeluriViitoare');
  });

  it('refuză valori absente, NaN sau infinite, nu doar valori în afara intervalului', () => {
    for (const value of [undefined, NaN, Number.POSITIVE_INFINITY]) {
      const snapshot = { ...validSnapshot(), programari: value } as SeedVerification;
      expect(() => assertSeedVerification(snapshot)).toThrow('programari');
    }
  });

  it('nu relaxează verificările de azi dacă lipsește indicatorul SQL pentru weekend', () => {
    const snapshot = { ...validSnapshot(), ziLucratoare: undefined } as unknown as SeedVerification;
    expect(() => assertSeedVerification(snapshot)).toThrow('ziLucratoare');
  });

  it('execută interogarea SQL pe aceeași sesiune și propagă încălcarea unui prag', async () => {
    const snapshot = { ...validSnapshot(), vaccinari: 449 };
    const manager = { query: jest.fn().mockResolvedValue([snapshot]) };
    await expect(verifySeed(manager)).rejects.toThrow('vaccinari');
    expect(manager.query).toHaveBeenCalledWith(SEED_VERIFICATION_SQL);
  });

  it('refuză un rezultat SQL gol', async () => {
    await expect(verifySeed({ query: jest.fn().mockResolvedValue([]) })).rejects.toThrow(
      'nu a întors rezultate',
    );
  });
});
