import pg from 'pg';

export const DATABASE_URL =
  process.env.UI_DATABASE_URL ?? 'postgresql://vetcare:vetcare@localhost:5432/vetcare';

export async function withDb<T>(run: (client: pg.Client) => Promise<T>): Promise<T> {
  const client = new pg.Client({ connectionString: DATABASE_URL });
  await client.connect();
  try {
    return await run(client);
  } finally {
    await client.end();
  }
}

/** Ziua calendaristică `YYYY-MM-DD` în Europe/Bucharest. */
export function clinicDay(date = new Date()): string {
  return new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/Bucharest' }).format(date);
}

/** Prima zi lucrătoare (L–V) de după `day`. */
export function nextWorkingDay(day: string): string {
  const date = new Date(`${day}T12:00:00Z`);
  do date.setUTCDate(date.getUTCDate() + 1);
  while ([0, 6].includes(date.getUTCDay()));
  return date.toISOString().slice(0, 10);
}

/**
 * Inserează o programare `programata` azi, la primul interval de 30 de minute deja trecut în
 * care medicul nu are programări active. Folosită doar când scenariul rulează în afara
 * programului (docs/DECIZII.md, F9).
 */
export async function insertPastAppointmentToday(
  animalId: number,
  medicId: number,
): Promise<{ id: number; dataOra: string }> {
  return withDb(async (client) => {
    const result = await client.query<{ id: number; data_ora: Date }>(
      `WITH zi AS (SELECT (now() AT TIME ZONE 'Europe/Bucharest')::date AS d),
       sloturi AS (
         SELECT (t AT TIME ZONE 'Europe/Bucharest') AS inceput
         FROM zi, generate_series(zi.d + time '09:00', zi.d + time '16:30', interval '30 minutes') AS t
       ),
       liber AS (
         SELECT inceput FROM sloturi s
         WHERE s.inceput + interval '30 minutes' <= now()
           AND NOT EXISTS (
             SELECT 1 FROM programari p
             WHERE p.medic_id = $2 AND p.status IN ('programata', 'efectuata')
               AND tstzrange(p.data_ora, p.data_ora_sfarsit, '[)')
                   && tstzrange(s.inceput, s.inceput + interval '30 minutes', '[)')
           )
         ORDER BY inceput DESC LIMIT 1
       )
       INSERT INTO programari (animal_id, medic_id, data_ora, data_ora_sfarsit, motiv, status, creat_de)
       SELECT $1, $2, inceput, inceput + interval '30 minutes', 'Consultație',
              'programata', (SELECT id FROM utilizatori WHERE email = 'receptie@vetcare.ro')
       FROM liber
       RETURNING id, data_ora`,
      [animalId, medicId],
    );
    if (!result.rows[0]) throw new Error('Nu există niciun interval trecut liber azi.');
    return { id: result.rows[0].id, dataOra: result.rows[0].data_ora.toISOString() };
  });
}
