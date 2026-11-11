/**
 * R2 — docs/RAPOARTE.md. `$1` = orizontul în zile, `$2` = include restanțele din ultimele 90 de zile,
 * `$3` = specia (sau null), `$4` = vaccinul (sau null).
 */
export const RAPELURI_SQL = `
SELECT r.*,
       EXISTS (SELECT 1 FROM programari p
                WHERE p.animal_id = r.animal_id AND p.status = 'programata' AND p.data_ora >= now()) AS are_programare
FROM v_rapeluri r
WHERE r.data_rapel <= current_date + $1::int
  AND (r.data_rapel >= current_date OR ($2::boolean AND r.data_rapel >= current_date - 90))
  AND ($3::int IS NULL OR r.specie_id = $3)
  AND ($4::int IS NULL OR r.medicament_id = $4)
ORDER BY r.data_rapel, r.proprietar`;
