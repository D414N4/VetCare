DO $$
BEGIN
  IF EXISTS (
    SELECT 1 FROM programari
    WHERE extract(isodow FROM data_ora AT TIME ZONE 'Europe/Bucharest') > 5
      OR (data_ora AT TIME ZONE 'Europe/Bucharest')::time < '09:00'
      OR (data_ora_sfarsit AT TIME ZONE 'Europe/Bucharest')::time > '17:00'
      OR (data_ora AT TIME ZONE 'Europe/Bucharest')::date <>
         (data_ora_sfarsit AT TIME ZONE 'Europe/Bucharest')::date
      OR extract(minute FROM data_ora) % 15 <> 0
      OR extract(second FROM data_ora) <> 0
      OR extract(epoch FROM data_ora_sfarsit - data_ora) / 60 NOT BETWEEN 15 AND 240
      OR (extract(epoch FROM data_ora_sfarsit - data_ora) / 60)::int % 15 <> 0
  ) THEN RAISE EXCEPTION 'BR-10/BR-11: programare în afara programului sau slot invalid'; END IF;

  IF EXISTS (
    SELECT 1 FROM programari p
    JOIN animale a ON a.id = p.animal_id
    JOIN proprietari o ON o.id = a.proprietar_id
    JOIN medici m ON m.id = p.medic_id
    WHERE p.data_ora > now() AND p.status = 'programata'
      AND (NOT a.activ OR NOT o.activ OR NOT m.activ)
  ) THEN RAISE EXCEPTION 'BR-05/BR-14: înregistrare inactivă cu programare viitoare'; END IF;

  IF EXISTS (
    SELECT 1 FROM consultatii c JOIN programari p ON p.id = c.programare_id
    WHERE c.animal_id <> p.animal_id OR c.medic_id <> p.medic_id
      OR c.data_ora <> p.data_ora OR p.status <> 'efectuata'
  ) OR EXISTS (
    SELECT 1 FROM programari p LEFT JOIN consultatii c ON c.programare_id = p.id
    WHERE p.status = 'efectuata' AND c.id IS NULL
  ) THEN RAISE EXCEPTION 'BR-20/BR-22: consultație inconsistentă cu programarea'; END IF;

  IF EXISTS (
    SELECT 1 FROM consultatii c
    WHERE c.inchisa AND (nullif(trim(c.diagnostic), '') IS NULL OR c.data_inchiderii IS NULL
      OR NOT EXISTS (SELECT 1 FROM servicii_prestate s WHERE s.consultatie_id = c.id))
  ) THEN RAISE EXCEPTION 'BR-25: consultație închisă incompletă'; END IF;

  IF EXISTS (
    SELECT 1 FROM prescriptii p JOIN medicamente m ON m.id = p.medicament_id WHERE m.este_vaccin
  ) THEN RAISE EXCEPTION 'BR-30: vaccin introdus ca prescripție'; END IF;

  IF EXISTS (
    SELECT 1 FROM vaccinari v
    JOIN medicamente m ON m.id = v.medicament_id
    LEFT JOIN consultatii c ON c.id = v.consultatie_id
    WHERE NOT m.este_vaccin
      OR (v.consultatie_id IS NOT NULL AND
        (v.animal_id <> c.animal_id OR v.data_administrarii <> (c.data_ora AT TIME ZONE 'Europe/Bucharest')::date))
      OR v.data_administrarii > current_date
  ) THEN RAISE EXCEPTION 'BR-31/BR-33: vaccinare inconsistentă'; END IF;

  IF EXISTS (
    SELECT 1 FROM facturi f JOIN consultatii c ON c.id = f.consultatie_id
    WHERE NOT c.inchisa OR f.total <>
      coalesce((SELECT sum(s.cantitate * s.pret_aplicat) FROM servicii_prestate s WHERE s.consultatie_id = c.id), 0)
      + coalesce((SELECT sum(p.cantitate * p.pret_aplicat) FROM prescriptii p WHERE p.consultatie_id = c.id AND p.eliberat), 0)
      OR f.data_emiterii < c.data_inchiderii
      OR f.data_platii > now()
  ) THEN RAISE EXCEPTION 'BR-40/BR-41: factură inconsistentă'; END IF;

  IF EXISTS (
    SELECT 1 FROM animale WHERE data_nasterii > current_date
  ) THEN RAISE EXCEPTION 'BR-03: data nașterii în viitor'; END IF;

  IF EXISTS (
    SELECT 1 FROM medicamente WHERE stoc_curent < 0
  ) THEN RAISE EXCEPTION 'BR-50: stoc negativ'; END IF;
END
$$;
SELECT 'Invariante seed BR: OK' AS rezultat;
