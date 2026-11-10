import type { MigrationInterface, QueryRunner } from 'typeorm';

export class ReportViews1794326400001 implements MigrationInterface {
  name = 'ReportViews1794326400001';

  async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`-- =============================================================================
-- VIEW-URI PENTRU RAPOARTE
-- =============================================================================
-- Toate datele calendaristice derivate din timestamptz se calculează în
-- fusul orar al clinicii, Europe/Bucharest.

-- R2. Ultima vaccinare per (animal, vaccin) care are rapel programat.
CREATE VIEW v_rapeluri AS
SELECT t.vaccinare_id, t.animal_id, t.animal_nume, t.specie_id, t.specie,
       t.proprietar_id, t.proprietar, t.telefon, t.email,
       t.medicament_id, t.vaccin, t.data_administrarii, t.data_rapel,
       (t.data_rapel - current_date) AS zile_ramase
FROM (
    SELECT v.id AS vaccinare_id,
           a.id AS animal_id, a.nume AS animal_nume, s.id AS specie_id, s.denumire AS specie,
           p.id AS proprietar_id, p.nume || ' ' || p.prenume AS proprietar,
           p.telefon, p.email,
           m.id AS medicament_id, m.denumire AS vaccin,
           v.data_administrarii, v.data_rapel,
           row_number() OVER (PARTITION BY v.animal_id, v.medicament_id
                              ORDER BY v.data_administrarii DESC, v.id DESC) AS rn
    FROM vaccinari v
    JOIN animale a     ON a.id = v.animal_id
    JOIN specii s      ON s.id = a.specie_id
    JOIN proprietari p ON p.id = a.proprietar_id
    JOIN medicamente m ON m.id = v.medicament_id
    WHERE a.activ AND p.activ
) t
WHERE t.rn = 1 AND t.data_rapel IS NOT NULL;

-- R3, R6. O linie de venit per serviciu prestat / medicament eliberat, doar pentru facturi plătite.
CREATE VIEW v_linii_venit AS
SELECT f.id AS factura_id, f.numar, f.data_platii,
       (f.data_platii AT TIME ZONE 'Europe/Bucharest')::date AS zi_plata,
       c.id AS consultatie_id, c.medic_id, a.specie_id,
       'serviciu'::varchar AS tip, sv.categorie, sv.denumire AS element,
       sp.cantitate::numeric AS cantitate, sp.pret_aplicat,
       (sp.cantitate * sp.pret_aplicat)::numeric(12,2) AS valoare
FROM facturi f
JOIN consultatii c        ON c.id = f.consultatie_id
JOIN animale a            ON a.id = c.animal_id
JOIN servicii_prestate sp ON sp.consultatie_id = c.id
JOIN servicii sv          ON sv.id = sp.serviciu_id
WHERE f.status = 'platita'
UNION ALL
SELECT f.id, f.numar, f.data_platii,
       (f.data_platii AT TIME ZONE 'Europe/Bucharest')::date,
       c.id, c.medic_id, a.specie_id,
       'medicament'::varchar, 'medicamente'::varchar, md.denumire,
       pr.cantitate, pr.pret_aplicat,
       (pr.cantitate * pr.pret_aplicat)::numeric(12,2)
FROM facturi f
JOIN consultatii c   ON c.id = f.consultatie_id
JOIN animale a       ON a.id = c.animal_id
JOIN prescriptii pr  ON pr.consultatie_id = c.id AND pr.eliberat
JOIN medicamente md  ON md.id = pr.medicament_id
WHERE f.status = 'platita';

-- R4. Programări per medic și zi, pe statusuri.
CREATE VIEW v_ocupare_medici AS
SELECT pr.medic_id,
       md.nume || ' ' || md.prenume AS medic,
       (pr.data_ora AT TIME ZONE 'Europe/Bucharest')::date AS zi,
       count(*)                                          AS total,
       count(*) FILTER (WHERE pr.status = 'programata')  AS programate,
       count(*) FILTER (WHERE pr.status = 'efectuata')   AS efectuate,
       count(*) FILTER (WHERE pr.status = 'anulata')     AS anulate,
       count(*) FILTER (WHERE pr.status = 'neprezentat') AS neprezentari,
       coalesce(sum(extract(epoch FROM pr.data_ora_sfarsit - pr.data_ora) / 60)
                FILTER (WHERE pr.status IN ('programata', 'efectuata')), 0)::int AS minute_ocupate
FROM programari pr
JOIN medici md ON md.id = pr.medic_id
GROUP BY pr.medic_id, md.nume, md.prenume, (pr.data_ora AT TIME ZONE 'Europe/Bucharest')::date;

-- R5. Consumul de medicamente: eliberări din prescripții + vaccinuri administrate în clinică.
CREATE VIEW v_consum_medicamente AS
SELECT pr.medicament_id,
       (c.data_ora AT TIME ZONE 'Europe/Bucharest')::date AS zi,
       pr.cantitate,
       'prescriptie'::varchar AS sursa
FROM prescriptii pr
JOIN consultatii c ON c.id = pr.consultatie_id
WHERE pr.eliberat
UNION ALL
SELECT v.medicament_id, v.data_administrarii, 1::numeric, 'vaccinare'::varchar
FROM vaccinari v
WHERE v.consultatie_id IS NOT NULL;

-- R5. Situația stocului.
CREATE VIEW v_stoc_medicamente AS
SELECT m.id AS medicament_id, m.denumire, m.forma, m.unitate_masura,
       m.este_vaccin, m.pret_unitar, m.stoc_curent, m.stoc_minim,
       CASE
           WHEN m.stoc_curent < m.stoc_minim       THEN 'critic'
           WHEN m.stoc_curent < m.stoc_minim * 1.5 THEN 'atentie'
           ELSE 'ok'
       END AS stare_stoc
FROM medicamente m
WHERE m.activ;

-- R1, R6. Consultații cu animal, specie, proprietar și medic.
CREATE VIEW v_consultatii_detaliu AS
SELECT c.id AS consultatie_id, c.data_ora,
       (c.data_ora AT TIME ZONE 'Europe/Bucharest')::date AS zi,
       c.inchisa, c.diagnostic,
       a.id AS animal_id, a.nume AS animal_nume,
       s.id AS specie_id, s.denumire AS specie,
       p.id AS proprietar_id, p.nume || ' ' || p.prenume AS proprietar,
       md.id AS medic_id, md.nume || ' ' || md.prenume AS medic
FROM consultatii c
JOIN animale a     ON a.id = c.animal_id
JOIN specii s      ON s.id = a.specie_id
JOIN proprietari p ON p.id = a.proprietar_id
JOIN medici md     ON md.id = c.medic_id;
`);
  }

  async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
DROP VIEW v_consultatii_detaliu;
DROP VIEW v_stoc_medicamente;
DROP VIEW v_consum_medicamente;
DROP VIEW v_ocupare_medici;
DROP VIEW v_linii_venit;
DROP VIEW v_rapeluri;
`);
  }
}
