/**
 * R4 — docs/RAPOARTE.md. `$1`, `$2` = prima și ultima zi a perioadei (inclusiv),
 * `$3` = lista medicilor (sau null pentru toți).
 */

/** Toți medicii activi, plus inactivii care au programări în perioadă. */
export const OCUPARE_MEDICI_SQL = `
WITH zile AS (
  SELECT count(*)::int AS n
  FROM generate_series($1::date, $2::date, interval '1 day') d
  WHERE extract(isodow FROM d) < 6
)
SELECT m.id AS medic_id, m.nume || ' ' || m.prenume AS medic,
       coalesce(sum(o.total), 0)::int AS total,
       coalesce(sum(o.efectuate), 0)::int AS efectuate,
       coalesce(sum(o.programate), 0)::int AS programate,
       coalesce(sum(o.anulate), 0)::int AS anulate,
       coalesce(sum(o.neprezentari), 0)::int AS neprezentari,
       coalesce(sum(o.minute_ocupate), 0)::int AS minute_ocupate,
       round(100.0 * coalesce(sum(o.anulate), 0) / nullif(sum(o.total), 0), 1) AS rata_anulare_pct,
       round(100.0 * coalesce(sum(o.neprezentari), 0) / nullif(sum(o.total), 0), 1) AS rata_neprezentare_pct,
       round(100.0 * coalesce(sum(o.minute_ocupate), 0) / nullif(zile.n * 480, 0), 1) AS grad_ocupare_pct
FROM medici m
CROSS JOIN zile
LEFT JOIN v_ocupare_medici o ON o.medic_id = m.id AND o.zi BETWEEN $1 AND $2
WHERE (m.activ OR o.medic_id IS NOT NULL)
  AND ($3::int[] IS NULL OR m.id = ANY($3))
GROUP BY m.id, m.nume, m.prenume, zile.n
ORDER BY m.nume, m.prenume`;

/** `saptamana` = data zilei de luni. */
export const OCUPARE_PE_SAPTAMANI_SQL = `
SELECT date_trunc('week', zi)::date AS saptamana, medic_id, medic,
       sum(total)::int AS total, sum(efectuate)::int AS efectuate, sum(anulate)::int AS anulate
FROM v_ocupare_medici
WHERE zi BETWEEN $1 AND $2 AND ($3::int[] IS NULL OR medic_id = ANY($3))
GROUP BY 1, 2, 3
ORDER BY 1, 3`;

export const OCUPARE_PE_ZILE_SQL = `
SELECT extract(isodow FROM zi)::int AS zi_saptamana, sum(total)::int AS total
FROM v_ocupare_medici
WHERE zi BETWEEN $1 AND $2 AND ($3::int[] IS NULL OR medic_id = ANY($3))
GROUP BY 1
ORDER BY 1`;
