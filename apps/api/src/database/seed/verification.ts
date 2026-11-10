import type { EntityManager } from 'typeorm';
import { MEDICINES } from './data/catalogs';

export const SEED_LIMITS = [
  { metric: 'proprietari', min: 300, max: 300 },
  { metric: 'animale', min: 420, max: 480 },
  { metric: 'programari', min: 2400, max: 3300 },
  { metric: 'consultatii', min: 1900, max: 2700 },
  { metric: 'serviciiPrestate', min: 2600, max: 4300 },
  { metric: 'prescriptii', min: 1100, max: 2400 },
  { metric: 'vaccinari', min: 450, max: 850 },
  { metric: 'facturi', min: 1850, max: 2700 },
  { metric: 'programariAzi', min: 10, workingDaysOnly: true },
  { metric: 'rapeluriViitoare', min: 25 },
  { metric: 'rapeluriRestante', min: 5 },
  { metric: 'stocCritic', min: 3, max: 3 },
  { metric: 'stocAtentie', min: 3, max: 3 },
  { metric: 'facturiAnulate', min: 6, max: 6 },
  { metric: 'facturiEmise', min: 5 },
  { metric: 'totaluriInconsistente', min: 0, max: 0 },
  { metric: 'consultatiiDeschise', min: 1, workingDaysOnly: true },
  { metric: 'stocPurevax', min: 20 },
  { metric: 'stocMeloxicam', min: 300 },
  { metric: 'refacturari', min: 6, max: 6 },
  { metric: 'medici', min: 5, max: 5 },
  { metric: 'utilizatori', min: 8, max: 8 },
  { metric: 'specii', min: 7, max: 7 },
  { metric: 'servicii', min: 27, max: 27 },
  { metric: 'medicamente', min: 23, max: 23 },
  { metric: 'proprietariInactivi', min: 8, max: 8 },
  { metric: 'animaleInactive', min: 12, max: 12 },
  { metric: 'programariInvalide', min: 0, max: 0 },
  { metric: 'programariSuprapuse', min: 0, max: 0 },
  { metric: 'animaleRepetatePeZi', min: 0, max: 0 },
  { metric: 'programariViitoareInactive', min: 0, max: 0 },
  { metric: 'istoricMedicInactivRecent', min: 0, max: 0 },
  { metric: 'pacientiNeinregistrati', min: 0, max: 0 },
  { metric: 'legaturiConsultatiiInvalide', min: 0, max: 0 },
  { metric: 'consultatiiIstoricDeschise', min: 0, max: 0 },
  { metric: 'facturiConsultatiiDeschise', min: 0, max: 0 },
  { metric: 'toateTotalurileInconsistente', min: 0, max: 0 },
  { metric: 'prescriptiiIncompatibile', min: 0, max: 0 },
  { metric: 'vaccinariIncompatibile', min: 0, max: 0 },
  { metric: 'serviciiIncompatibile', min: 0, max: 0 },
  { metric: 'preturiNeinghetate', min: 0, max: 0 },
] as const;

export type SeedMetric = (typeof SEED_LIMITS)[number]['metric'];
export type SeedVerification = Record<SeedMetric, number> & { ziLucratoare: boolean };

const compatibility = MEDICINES.map(
  (medicine, index) => `(${index + 1}, ARRAY[${medicine[6].join(',')}])`,
).join(',\n');

export const SEED_VERIFICATION_SQL = `
WITH compatibilitate (medicament_id, specii) AS (VALUES ${compatibility}),
calendar AS (
  SELECT p.*,
    p.data_ora AT TIME ZONE 'Europe/Bucharest' AS inceput,
    p.data_ora_sfarsit AT TIME ZONE 'Europe/Bucharest' AS sfarsit
  FROM programari p
)
SELECT
  extract(isodow FROM current_date) BETWEEN 1 AND 5 AS "ziLucratoare",
  (SELECT count(*)::int FROM proprietari) AS "proprietari",
  (SELECT count(*)::int FROM animale) AS "animale",
  (SELECT count(*)::int FROM programari) AS "programari",
  (SELECT count(*)::int FROM consultatii) AS "consultatii",
  (SELECT count(*)::int FROM servicii_prestate) AS "serviciiPrestate",
  (SELECT count(*)::int FROM prescriptii) AS "prescriptii",
  (SELECT count(*)::int FROM vaccinari) AS "vaccinari",
  (SELECT count(*)::int FROM facturi) AS "facturi",
  (SELECT count(*)::int FROM calendar WHERE inceput::date = current_date) AS "programariAzi",
  (SELECT count(*)::int FROM v_rapeluri
    WHERE data_rapel BETWEEN current_date AND current_date + 30) AS "rapeluriViitoare",
  (SELECT count(*)::int FROM v_rapeluri
    WHERE data_rapel BETWEEN current_date - 90 AND current_date - 1) AS "rapeluriRestante",
  (SELECT count(*)::int FROM v_stoc_medicamente WHERE stare_stoc = 'critic') AS "stocCritic",
  (SELECT count(*)::int FROM v_stoc_medicamente WHERE stare_stoc = 'atentie') AS "stocAtentie",
  (SELECT count(*)::int FROM facturi WHERE status = 'anulata') AS "facturiAnulate",
  (SELECT count(*)::int FROM facturi WHERE status = 'emisa') AS "facturiEmise",
  (SELECT count(*)::int FROM facturi f WHERE f.status = 'platita'
    AND f.total <> (SELECT coalesce(sum(valoare), 0) FROM v_linii_venit l
                    WHERE l.factura_id = f.id)) AS "totaluriInconsistente",
  (SELECT count(*)::int FROM consultatii WHERE NOT inchisa) AS "consultatiiDeschise",
  (SELECT stoc_curent::float8 FROM medicamente WHERE denumire = 'Purevax RCPCh') AS "stocPurevax",
  (SELECT stoc_curent::float8 FROM medicamente WHERE denumire = 'Meloxicam 1,5 mg/ml') AS "stocMeloxicam",
  (SELECT count(*)::int FROM facturi f WHERE f.status = 'anulata' AND EXISTS (
    SELECT 1 FROM facturi r WHERE r.consultatie_id = f.consultatie_id
      AND r.status = 'platita' AND r.numar <> f.numar AND r.total = f.total
  )) AS "refacturari",
  (SELECT count(*)::int FROM medici) AS "medici",
  (SELECT count(*)::int FROM utilizatori) AS "utilizatori",
  (SELECT count(*)::int FROM specii) AS "specii",
  (SELECT count(*)::int FROM servicii) AS "servicii",
  (SELECT count(*)::int FROM medicamente) AS "medicamente",
  (SELECT count(*)::int FROM proprietari WHERE NOT activ) AS "proprietariInactivi",
  (SELECT count(*)::int FROM animale WHERE NOT activ) AS "animaleInactive",
  (SELECT count(*)::int FROM calendar WHERE
    extract(isodow FROM inceput) NOT BETWEEN 1 AND 5 OR inceput::date <> sfarsit::date
    OR inceput::time < time '09:00' OR sfarsit::time > time '17:00'
    OR mod(extract(minute FROM inceput)::int, 15) <> 0 OR extract(second FROM inceput) <> 0
    OR extract(epoch FROM data_ora_sfarsit - data_ora) NOT BETWEEN 900 AND 14400
    OR mod(extract(epoch FROM data_ora_sfarsit - data_ora)::int, 900) <> 0
  ) AS "programariInvalide",
  (SELECT count(*)::int FROM programari p JOIN programari q ON p.id < q.id
    AND p.medic_id = q.medic_id
    AND p.status IN ('programata', 'efectuata') AND q.status IN ('programata', 'efectuata')
    AND tstzrange(p.data_ora, p.data_ora_sfarsit, '[)') &&
        tstzrange(q.data_ora, q.data_ora_sfarsit, '[)')) AS "programariSuprapuse",
  (SELECT count(*)::int FROM (
    SELECT animal_id, inceput::date FROM calendar GROUP BY 1, 2 HAVING count(*) > 1
  ) d) AS "animaleRepetatePeZi",
  (SELECT count(*)::int FROM calendar p JOIN animale a ON a.id = p.animal_id
    JOIN proprietari o ON o.id = a.proprietar_id JOIN medici m ON m.id = p.medic_id
    WHERE p.inceput::date > current_date AND (NOT a.activ OR NOT o.activ OR NOT m.activ)
  ) AS "programariViitoareInactive",
  (SELECT count(*)::int FROM calendar p JOIN medici m ON m.id = p.medic_id
    WHERE NOT m.activ AND p.inceput::date >= (current_date - interval '4 months')::date
  ) AS "istoricMedicInactivRecent",
  (SELECT count(*)::int FROM calendar p JOIN animale a ON a.id = p.animal_id
    JOIN proprietari o ON o.id = a.proprietar_id
    WHERE a.creat_la > p.data_ora OR o.creat_la > p.data_ora OR a.data_nasterii > p.inceput::date
  ) AS "pacientiNeinregistrati",
  ((SELECT count(*)::int FROM programari p LEFT JOIN consultatii c ON c.programare_id = p.id
    WHERE p.status = 'efectuata' AND (c.id IS NULL OR c.animal_id <> p.animal_id
      OR c.medic_id <> p.medic_id OR c.data_ora <> p.data_ora)) +
   (SELECT count(*)::int FROM consultatii c JOIN programari p ON p.id = c.programare_id
    WHERE p.status <> 'efectuata')) AS "legaturiConsultatiiInvalide",
  (SELECT count(*)::int FROM consultatii WHERE NOT inchisa
    AND (data_ora AT TIME ZONE 'Europe/Bucharest')::date < current_date
  ) AS "consultatiiIstoricDeschise",
  (SELECT count(*)::int FROM facturi f JOIN consultatii c ON c.id = f.consultatie_id
    WHERE NOT c.inchisa) AS "facturiConsultatiiDeschise",
  (SELECT count(*)::int FROM facturi f WHERE f.total <>
    (SELECT coalesce(sum(s.cantitate * s.pret_aplicat), 0) FROM servicii_prestate s
      WHERE s.consultatie_id = f.consultatie_id) +
    (SELECT coalesce(sum(p.cantitate * p.pret_aplicat), 0) FROM prescriptii p
      WHERE p.consultatie_id = f.consultatie_id AND p.eliberat)
  ) AS "toateTotalurileInconsistente",
  (SELECT count(*)::int FROM prescriptii p JOIN medicamente m ON m.id = p.medicament_id
    JOIN compatibilitate x ON x.medicament_id = m.id
    JOIN consultatii c ON c.id = p.consultatie_id JOIN animale a ON a.id = c.animal_id
    WHERE m.este_vaccin OR NOT (a.specie_id = ANY(x.specii))
  ) AS "prescriptiiIncompatibile",
  (SELECT count(*)::int FROM vaccinari v JOIN medicamente m ON m.id = v.medicament_id
    JOIN compatibilitate x ON x.medicament_id = m.id JOIN animale a ON a.id = v.animal_id
    LEFT JOIN consultatii c ON c.id = v.consultatie_id
    WHERE NOT m.este_vaccin OR NOT (a.specie_id = ANY(x.specii))
      OR v.data_administrarii > current_date OR v.data_administrarii < a.data_nasterii
      OR (c.id IS NOT NULL AND (c.animal_id <> a.id
          OR v.data_administrarii <> (c.data_ora AT TIME ZONE 'Europe/Bucharest')::date))
  ) AS "vaccinariIncompatibile",
  (SELECT count(*)::int FROM servicii_prestate s JOIN consultatii c ON c.id = s.consultatie_id
    JOIN animale a ON a.id = c.animal_id
    WHERE (s.serviciu_id = 18 AND (a.specie_id <> 2 OR a.sex <> 'F'))
       OR (s.serviciu_id = 19 AND (a.specie_id <> 1 OR a.sex <> 'F'))
       OR (s.serviciu_id = 20 AND (a.specie_id <> 2 OR a.sex <> 'M'))
       OR (s.serviciu_id = 21 AND (a.specie_id <> 1 OR a.sex <> 'M'))
       OR (s.serviciu_id = 12 AND a.specie_id <> 2)
       OR (s.serviciu_id IN (6, 7, 23, 24, 25) AND a.specie_id NOT IN (1, 2))
       OR (s.serviciu_id IN (5, 9) AND a.specie_id NOT IN (1, 2, 3))
  ) AS "serviciiIncompatibile",
  ((SELECT count(*)::int FROM servicii_prestate p JOIN servicii s ON s.id = p.serviciu_id
      WHERE p.pret_aplicat <> s.pret OR NOT s.activ) +
   (SELECT count(*)::int FROM prescriptii p JOIN medicamente m ON m.id = p.medicament_id
      WHERE p.pret_aplicat <> m.pret_unitar OR NOT m.activ)) AS "preturiNeinghetate"
`;

export function assertSeedVerification(snapshot: SeedVerification): void {
  const failures: string[] = [];
  if (typeof snapshot.ziLucratoare !== 'boolean') {
    failures.push('ziLucratoare: rezultatul SQL trebuie să fie boolean.');
  }
  for (const limit of SEED_LIMITS) {
    if ('workingDaysOnly' in limit && snapshot.ziLucratoare === false) {
      continue;
    }
    const value = snapshot[limit.metric];
    const maximum = 'max' in limit ? limit.max : Number.POSITIVE_INFINITY;
    if (!Number.isFinite(value) || value < limit.min || value > maximum) {
      failures.push(`${limit.metric}: ${value}; așteptat ${limit.min}–${maximum}`);
    }
  }
  if (failures.length > 0) {
    throw new Error(`Verificarea seed-ului a eșuat:\n${failures.join('\n')}`);
  }
}

export async function verifySeed(manager: Pick<EntityManager, 'query'>): Promise<SeedVerification> {
  const [snapshot] = await manager.query<SeedVerification[]>(SEED_VERIFICATION_SQL);
  if (!snapshot) {
    throw new Error('Verificarea seed-ului nu a întors rezultate.');
  }
  assertSeedVerification(snapshot);
  return snapshot;
}
