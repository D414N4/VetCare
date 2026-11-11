/** R1 — docs/RAPOARTE.md. `$1` = animalul. */

export const FISA_CONSULTATII_SQL = `
SELECT cd.consultatie_id AS id, cd.data_ora, cd.medic, cd.inchisa, cd.diagnostic,
       c.greutate_kg, c.temperatura, c.anamneza, c.recomandari,
       (SELECT string_agg(sv.denumire || CASE WHEN sp.cantitate > 1 THEN ' ×' || sp.cantitate ELSE '' END,
                          ', ' ORDER BY sv.denumire)
          FROM servicii_prestate sp JOIN servicii sv ON sv.id = sp.serviciu_id
         WHERE sp.consultatie_id = c.id) AS servicii,
       (SELECT coalesce(json_agg(json_build_object(
                  'medicament', m.denumire, 'cantitate', pr.cantitate, 'unitate', m.unitate_masura,
                  'doza', pr.doza, 'durataZile', pr.durata_zile, 'instructiuni', pr.instructiuni,
                  'eliberat', pr.eliberat) ORDER BY pr.id), '[]')
          FROM prescriptii pr JOIN medicamente m ON m.id = pr.medicament_id
         WHERE pr.consultatie_id = c.id) AS prescriptii
FROM v_consultatii_detaliu cd
JOIN consultatii c ON c.id = cd.consultatie_id
WHERE cd.animal_id = $1
ORDER BY cd.data_ora DESC`;

export const FISA_VACCINARI_SQL = `
SELECT v.id, m.denumire AS vaccin, v.data_administrarii, v.data_rapel, v.serie_lot, v.observatii,
       (v.consultatie_id IS NULL) AS externa,
       CASE WHEN v.data_rapel IS NULL THEN 'fara'
            WHEN row_number() OVER (PARTITION BY v.medicament_id
                                    ORDER BY v.data_administrarii DESC, v.id DESC) > 1 THEN 'efectuat'
            WHEN v.data_rapel < current_date THEN 'restant'
            WHEN v.data_rapel <= current_date + 30 THEN 'curand'
            ELSE 'valabil' END AS stare_rapel
FROM vaccinari v
JOIN medicamente m ON m.id = v.medicament_id
WHERE v.animal_id = $1
ORDER BY v.data_administrarii DESC, v.id DESC`;

export const FISA_GREUTATE_SQL = `
SELECT (data_ora AT TIME ZONE 'Europe/Bucharest')::date AS data, greutate_kg
FROM consultatii
WHERE animal_id = $1 AND greutate_kg IS NOT NULL
ORDER BY data_ora`;
