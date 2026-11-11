/** R3 — docs/RAPOARTE.md. `$1`, `$2` = prima și ultima zi a perioadei (inclusiv). */

/** Sumarul; rulat și pentru perioada anterioară, de aceeași lungime. */
export const INCASARI_SUMAR_SQL = `
SELECT coalesce(sum(total), 0) AS total_incasat, count(*)::int AS nr_facturi,
       round(coalesce(avg(total), 0), 2) AS valoare_medie
FROM facturi
WHERE status = 'platita'
  AND (data_platii AT TIME ZONE 'Europe/Bucharest')::date BETWEEN $1 AND $2`;

/** Pe luni, inclusiv lunile fără încasări; refolosit de tabloul de bord. */
export const INCASARI_PE_LUNI_SQL = `
SELECT to_char(l.luna, 'YYYY-MM') AS luna, coalesce(sum(v.valoare), 0) AS total,
       count(DISTINCT v.factura_id)::int AS nr_facturi
FROM generate_series(date_trunc('month', $1::date), date_trunc('month', $2::date), interval '1 month') AS l(luna)
LEFT JOIN v_linii_venit v ON date_trunc('month', v.zi_plata) = l.luna AND v.zi_plata BETWEEN $1 AND $2
GROUP BY l.luna
ORDER BY l.luna`;

export const INCASARI_PE_MEDICI_SQL = `
SELECT l.medic_id, m.nume || ' ' || m.prenume AS medic, count(DISTINCT l.factura_id)::int AS nr_facturi,
       sum(l.valoare) AS total,
       round(100.0 * sum(l.valoare) / nullif(sum(sum(l.valoare)) OVER (), 0), 1) AS procent
FROM v_linii_venit l
JOIN medici m ON m.id = l.medic_id
WHERE l.zi_plata BETWEEN $1 AND $2
GROUP BY l.medic_id, m.nume, m.prenume
ORDER BY total DESC`;

export const INCASARI_PE_CATEGORII_SQL = `
SELECT categorie, sum(valoare) AS total,
       round(100.0 * sum(valoare) / nullif(sum(sum(valoare)) OVER (), 0), 1) AS procent
FROM v_linii_venit
WHERE zi_plata BETWEEN $1 AND $2
GROUP BY categorie
ORDER BY total DESC`;

export const INCASARI_PE_METODE_SQL = `
SELECT metoda_plata, sum(total) AS total, count(*)::int AS nr_facturi
FROM facturi
WHERE status = 'platita' AND (data_platii AT TIME ZONE 'Europe/Bucharest')::date BETWEEN $1 AND $2
GROUP BY metoda_plata
ORDER BY total DESC`;
