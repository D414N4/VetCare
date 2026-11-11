/**
 * R5 — docs/RAPOARTE.md. `$1`, `$2` = perioada de consum (inclusiv), `$3` = starea stocului
 * (sau null), `$4` = doar vaccinuri / doar medicamente (sau null).
 */
export const STOC_SQL = `
SELECT s.medicament_id, s.denumire, s.forma, s.unitate_masura, s.este_vaccin, s.pret_unitar,
       s.stoc_curent, s.stoc_minim, s.stare_stoc,
       coalesce(c.consum, 0) AS consum_perioada,
       round(coalesce(c.consum, 0) / ($2::date - $1::date + 1), 2) AS consum_mediu_zi,
       CASE WHEN coalesce(c.consum, 0) = 0 THEN NULL
            ELSE floor(s.stoc_curent / (c.consum / ($2::date - $1::date + 1)))::int END AS zile_acoperire,
       round(s.stoc_curent * s.pret_unitar, 2) AS valoare_stoc,
       round(coalesce(c.consum, 0) * s.pret_unitar, 2) AS valoare_consum,
       CASE WHEN s.stare_stoc = 'ok' THEN 0
            ELSE ceil(greatest(2 * s.stoc_minim - s.stoc_curent, 0)) END AS necesar_comanda
FROM v_stoc_medicamente s
LEFT JOIN (
  SELECT medicament_id, sum(cantitate) AS consum
  FROM v_consum_medicamente
  WHERE zi BETWEEN $1 AND $2
  GROUP BY medicament_id
) c ON c.medicament_id = s.medicament_id
WHERE ($3::varchar IS NULL OR s.stare_stoc = $3)
  AND ($4::boolean IS NULL OR s.este_vaccin = $4)
ORDER BY CASE s.stare_stoc WHEN 'critic' THEN 0 WHEN 'atentie' THEN 1 ELSE 2 END, s.denumire`;
