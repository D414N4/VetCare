import { translateDatabaseError } from './database-exception.filter';

describe('Traducerea erorilor PostgreSQL', () => {
  it.each([
    ['uq_animale_microcip', 'Există deja un animal cu acest microcip.'],
    ['uq_utilizatori_email', 'Există deja un cont cu acest email.'],
    ['uq_servicii_denumire', 'Există deja o înregistrare cu această denumire.'],
    ['uq_servicii_prestate', 'Serviciul este deja adăugat; modificați cantitatea.'],
    ['uq_facturi_consultatie_activa', 'Consultația are deja o factură activă.'],
    ['uq_consultatii_programare', 'Programarea are deja o consultație.'],
  ])('traduce unicitatea %s', (constraint, message) => {
    const error = Object.assign(new Error(), { code: '23505', constraint });
    expect(translateDatabaseError(error, 'INSERT')?.getResponse()).toMatchObject({
      statusCode: 409,
      message,
      error: 'Conflict',
    });
  });

  it('BR-04: distinge ștergerea referită de inserarea cu FK invalid', () => {
    const error = Object.assign(new Error(), { code: '23503' });
    expect(translateDatabaseError(error, 'DELETE FROM animale')?.getStatus()).toBe(409);
    expect(translateDatabaseError(error, 'INSERT INTO animale')?.getStatus()).toBe(400);
  });

  it('BR-13: traduce garanția de excludere fără a expune SQL', () => {
    const error = Object.assign(new Error(), { code: '23P01' });
    expect(translateDatabaseError(error, '')?.getResponse()).toMatchObject({
      statusCode: 409,
      message: 'Medicul are deja o programare în intervalul ales.',
    });
  });

  it('traduce stocul negativ și nu maschează alte erori', () => {
    const error = Object.assign(new Error(), { code: '23514', constraint: 'chk_medicamente_stoc' });
    expect(translateDatabaseError(error, '')?.getResponse()).toMatchObject({
      statusCode: 400,
      message: 'Stoc insuficient.',
    });
    expect(translateDatabaseError(new Error(), '')).toBeNull();
  });
});
