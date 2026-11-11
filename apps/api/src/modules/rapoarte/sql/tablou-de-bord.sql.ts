/** Indicatorii din docs/RAPOARTE.md §7; `$1` este medicul pentru rolul medic, altfel null. */
export const INDICATORI_SQL = `
SELECT
  (SELECT count(*) FROM programari
    WHERE (data_ora AT TIME ZONE 'Europe/Bucharest')::date = current_date AND status <> 'anulata'
      AND ($1::int IS NULL OR medic_id = $1))::int AS programari_azi,
  (SELECT count(*) FROM programari
    WHERE (data_ora AT TIME ZONE 'Europe/Bucharest')::date = current_date AND status = 'programata'
      AND data_ora >= now() AND ($1::int IS NULL OR medic_id = $1))::int AS programari_ramase_azi,
  (SELECT count(*) FROM consultatii
    WHERE NOT inchisa AND ($1::int IS NULL OR medic_id = $1))::int AS consultatii_deschise,
  (SELECT count(*) FROM v_rapeluri
    WHERE data_rapel BETWEEN current_date AND current_date + 7)::int AS rapeluri_7_zile,
  (SELECT count(*) FROM v_stoc_medicamente WHERE stare_stoc = 'critic')::int AS medicamente_critice,
  (SELECT count(*) FROM facturi WHERE status = 'emisa')::int AS facturi_neplatite,
  (SELECT coalesce(sum(total), 0) FROM facturi WHERE status = 'emisa') AS total_neplatit,
  (SELECT coalesce(sum(total), 0) FROM facturi
    WHERE status = 'platita' AND date_trunc('month', data_platii) = date_trunc('month', now()))
    AS incasari_luna,
  (SELECT coalesce(sum(total), 0) FROM facturi
    WHERE status = 'platita'
      AND date_trunc('month', data_platii) = date_trunc('month', now()) - interval '1 month')
    AS incasari_luna_anterioara,
  (SELECT count(*) FROM consultatii c
    WHERE c.inchisa AND NOT EXISTS (
      SELECT 1 FROM facturi f WHERE f.consultatie_id = c.id AND f.status <> 'anulata'))::int
    AS consultatii_de_facturat`;
