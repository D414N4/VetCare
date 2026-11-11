/** R6 — docs/RAPOARTE.md. `$1`, `$2` = prima și ultima zi a perioadei (inclusiv). */

export const SPECII_SQL = `
SELECT s.id AS specie_id, s.denumire AS specie,
       (SELECT count(*) FROM animale a WHERE a.specie_id = s.id AND a.activ)::int AS pacienti_activi,
       coalesce(c.consultatii, 0) AS consultatii,
       coalesce(c.pacienti, 0) AS pacienti_consultati,
       coalesce(v.venit, 0) AS venit,
       round(coalesce(v.venit, 0) / nullif(c.consultatii, 0), 2) AS venit_mediu_consultatie
FROM specii s
LEFT JOIN (
  SELECT specie_id, count(*)::int AS consultatii, count(DISTINCT animal_id)::int AS pacienti
  FROM v_consultatii_detaliu
  WHERE zi BETWEEN $1 AND $2
  GROUP BY specie_id
) c ON c.specie_id = s.id
LEFT JOIN (
  SELECT specie_id, sum(valoare) AS venit
  FROM v_linii_venit
  WHERE zi_plata BETWEEN $1 AND $2
  GROUP BY specie_id
) v ON v.specie_id = s.id
ORDER BY consultatii DESC, s.denumire`;

/** Cele mai frecvente 5 servicii per specie. */
export const SPECII_TOP_SERVICII_SQL = `
SELECT specie_id, specie, serviciu, nr
FROM (
  SELECT cd.specie_id, cd.specie, sv.denumire AS serviciu, sum(sp.cantitate)::int AS nr,
         row_number() OVER (PARTITION BY cd.specie_id ORDER BY sum(sp.cantitate) DESC, sv.denumire) AS rn
  FROM v_consultatii_detaliu cd
  JOIN servicii_prestate sp ON sp.consultatie_id = cd.consultatie_id
  JOIN servicii sv ON sv.id = sp.serviciu_id
  WHERE cd.zi BETWEEN $1 AND $2
  GROUP BY cd.specie_id, cd.specie, sv.denumire
) t
WHERE rn <= 5
ORDER BY specie, nr DESC`;
