# VetCare — Rapoarte, tablou de bord, PDF și CSV

Rapoartele se bazează pe view-urile din `docs/schema.sql`. Interogările de mai jos au fost rulate pe PostgreSQL 16 și se folosesc **ca atare**, cu parametri (`$1`, `$2`…) prin `dataSource.query(sql, params)`. Ele stau în `apps/api/src/modules/rapoarte/sql/*.sql.ts`, ca șiruri exportate, câte un fișier per raport.

Reguli comune:

- Perioada (`de`, `pana`) e în zile `YYYY-MM-DD`, inclusive, în ora României. Lipsă → valorile implicite din fiecare raport. `pana < de` → 400 „Data de sfârșit trebuie să fie după data de început.”; mai mult de 366 de zile → 400 „Perioada maximă este de un an.”
- Numărătorile sunt convertite cu `::int` în SQL; sumele (`numeric`) se transformă cu `toNumber()` înainte de răspuns.
- Sesiunea DB are `timezone = Europe/Bucharest` (`docs/BRIEF.md` §4.2), deci `current_date` = ziua din România.
- Fiecare raport are în frontend: antet cu titlu și descriere de o propoziție, bara de filtre, indicatori (KPI), grafic(e), tabel, buton „Export CSV” (§9), stări de încărcare / gol / eroare.
- Graficele folosesc Recharts, culorile din tema Mantine (`docs/UI.md` §2) și au tooltip cu valori formatate (`1.234,50 lei`).

## R1. Fișa pacientului

**Întrebarea:** ce istoric medical are animalul?
**Rută UI:** `/animale/:id`. **Roluri:** A R M.

### API

`GET /api/rapoarte/fisa-pacient/:animalId`

```ts
export interface FisaPacientDto {
  animal: AnimalDto;
  proprietar: ProprietarDto;
  sumar: {
    nrConsultatii: number;
    ultimaConsultatie: string | null;          // ISO
    ultimaGreutateKg: number | null;
    urmatorulRapel: { vaccin: string; dataRapel: string } | null;
    nrProgramariViitoare: number;
  };
  consultatii: Array<{
    id: number; dataOra: string; medic: string; inchisa: boolean;
    greutateKg: number | null; temperatura: number | null;
    anamneza: string | null; diagnostic: string | null; recomandari: string | null;
    servicii: string | null;                   // „Consultație generală, Vaccinare ×2”
    prescriptii: Array<{ medicament: string; cantitate: number; unitate: string; doza: string;
                         durataZile: number | null; instructiuni: string | null; eliberat: boolean }>;
  }>;
  vaccinari: Array<{
    id: number; vaccin: string; dataAdministrarii: string; dataRapel: string | null;
    serieLot: string | null; observatii: string | null; externa: boolean;
    stareRapel: 'fara' | 'efectuat' | 'restant' | 'curand' | 'valabil';
  }>;
  evolutieGreutate: Array<{ data: string; greutateKg: number }>;
  programariViitoare: ProgramareDto[];
}
```

`GET /api/rapoarte/fisa-pacient/:animalId/pdf` → PDF (§8.1), fișier `Fisa-<NumeAnimal>-<AAAA-LL-ZZ>.pdf`.

### SQL

Consultații (cele mai noi primele):

```sql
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
ORDER BY cd.data_ora DESC;
```

Vaccinări, cu starea rapelului (`efectuat` = există o vaccinare mai nouă cu același vaccin):

```sql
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
ORDER BY v.data_administrarii DESC, v.id DESC;
```

Evoluția greutății:

```sql
SELECT (data_ora AT TIME ZONE 'Europe/Bucharest')::date AS data, greutate_kg
FROM consultatii
WHERE animal_id = $1 AND greutate_kg IS NOT NULL
ORDER BY data_ora;
```

Programări viitoare: prin repository, `animalId = $1`, `status = 'programata'`, `dataOra >= now()`, sortate crescător. `urmatorulRapel` = prima vaccinare cu `stareRapel` în (`restant`, `curand`, `valabil`) după `dataRapel` crescător.

### Ecran

Pagina `/animale/:id` (descrisă și în `docs/UI.md` §5.2):

- **Antet (card):** nume, specie, rasă, sex, vârstă (calculată din data nașterii: „3 ani și 2 luni”, „5 luni”, „12 zile”), culoare, microcip, sterilizat, badge „Inactiv” dacă e cazul; proprietarul cu link și telefon (`tel:`). Butoane: „Editează”, „Programare nouă” (modal cu animalul precompletat), „Consultație de urgență” (doar A M), „Export PDF”.
- **KPI-uri:** număr consultații, ultima vizită, ultima greutate, următorul rapel (colorat după stare).
- **Tab „Istoric medical”:** timeline Mantine, câte un item per consultație: data, medicul, diagnosticul (titlu), apoi greutate/temperatură, servicii, prescripții (cu „eliberat” / „rețetă”), recomandări; link „Deschide consultația”.
- **Tab „Vaccinări”:** tabel vaccin, data, rapel, stare (badge: restant roșu, curând portocaliu, valabil verde, efectuat gri, fără rapel gri deschis), serie lot, „externă”. Buton „Adaugă vaccinare externă”.
- **Tab „Greutate”:** grafic linie (`LineChart`), axa X date `DD.MM.YY`, axa Y kg; mesaj gol „Nu există măsurători de greutate.” dacă sunt sub 2 puncte.
- **Tab „Programări”:** programările viitoare, cu status și acțiune de anulare (A R).

## R2. Rapeluri scadente

**Întrebarea:** pe cine sunăm în următoarele zile pentru rapelul de vaccin?
**Rută UI:** `/rapoarte/rapeluri`. **Roluri:** A R M.

### API

`GET /api/rapoarte/rapeluri?zile=30&includeRestante=true&specieId=&medicamentId=`

- `zile`: 1–365, implicit 30. `includeRestante`: implicit `true`; include rapelurile depășite din ultimele 90 de zile.

```ts
export interface RapelDto {
  vaccinareId: number; animalId: number; animalNume: string; specieId: number; specie: string;
  proprietarId: number; proprietar: string; telefon: string; email: string | null;
  medicamentId: number; vaccin: string; dataAdministrarii: string; dataRapel: string;
  zileRamase: number;            // negativ = restant
  areProgramare: boolean;        // animalul are deja o programare viitoare
}
export interface RapeluriDto {
  items: RapelDto[];
  sumar: { total: number; restante: number; urmatoarele7Zile: number; faraProgramare: number };
}
```

### SQL

```sql
SELECT r.*,
       EXISTS (SELECT 1 FROM programari p
                WHERE p.animal_id = r.animal_id AND p.status = 'programata' AND p.data_ora >= now()) AS are_programare
FROM v_rapeluri r
WHERE r.data_rapel <= current_date + $1::int
  AND (r.data_rapel >= current_date OR ($2::boolean AND r.data_rapel >= current_date - 90))
  AND ($3::int IS NULL OR r.specie_id = $3)
  AND ($4::int IS NULL OR r.medicament_id = $4)
ORDER BY r.data_rapel, r.proprietar;
```

Sumarul se calculează în serviciu din rânduri.

### Ecran

- **Filtre:** orizont (`SegmentedControl`: 7 / 14 / 30 / 60 / 90 zile), comutator „Include restanțe (ultimele 90 de zile)”, specie, vaccin.
- **KPI-uri:** total rapeluri, restante (roșu), în următoarele 7 zile (portocaliu), fără programare.
- **Grafic:** bare pe săptămâni (numărul de rapeluri pe fiecare săptămână din orizont, restanțele grupate într-o bară „Restante”).
- **Tabel:** data rapelului (badge: restant roșu, ≤ 7 zile portocaliu, altfel neutru), zile rămase („în 5 zile”, „azi”, „acum 3 zile”), animal (link la fișă), specie, vaccin, ultima administrare, proprietar (link), telefon (`tel:`), email, „Programat” (iconiță) dacă `areProgramare`.
- **Acțiune pe rând** (A R): „Programează” → modalul de programare cu animalul și motivul „Rapel {vaccin}” precompletate.
- **Export CSV:** `rapeluri_<azi>.csv`.

## R3. Încasări

**Întrebarea:** cât a încasat clinica, de la ce medici și din ce?
**Rută UI:** `/rapoarte/incasari`. **Roluri:** A.

### API

`GET /api/rapoarte/incasari?de=&pana=` — implicit de la prima zi a lunii, acum 5 luni, până azi (6 luni calendaristice).

```ts
export interface IncasariDto {
  perioada: { de: string; pana: string };
  sumar: { totalIncasat: number; nrFacturi: number; valoareMedie: number;
           totalPerioadaAnterioara: number; variatiePct: number | null };
  peLuni: Array<{ luna: string; total: number; nrFacturi: number }>;     // „2026-11”, toate lunile, inclusiv cu 0
  peMedici: Array<{ medicId: number; medic: string; total: number; nrFacturi: number; procent: number }>;
  peCategorii: Array<{ categorie: CategorieServiciu | 'medicamente'; total: number; procent: number }>;
  peMetode: Array<{ metodaPlata: MetodaPlata; total: number; nrFacturi: number }>;
}
```

`totalPerioadaAnterioara` = același calcul pe perioada de aceeași lungime imediat dinainte; `variatiePct = (total − anterior) / anterior × 100`, `null` dacă anteriorul e 0.

### SQL

Sumar (și, cu alte date, perioada anterioară):

```sql
SELECT coalesce(sum(total), 0) AS total_incasat, count(*)::int AS nr_facturi,
       round(coalesce(avg(total), 0), 2) AS valoare_medie
FROM facturi
WHERE status = 'platita'
  AND (data_platii AT TIME ZONE 'Europe/Bucharest')::date BETWEEN $1 AND $2;
```

Pe luni, cu lunile fără încasări:

```sql
SELECT to_char(l.luna, 'YYYY-MM') AS luna, coalesce(sum(v.valoare), 0) AS total,
       count(DISTINCT v.factura_id)::int AS nr_facturi
FROM generate_series(date_trunc('month', $1::date), date_trunc('month', $2::date), interval '1 month') AS l(luna)
LEFT JOIN v_linii_venit v ON date_trunc('month', v.zi_plata) = l.luna AND v.zi_plata BETWEEN $1 AND $2
GROUP BY l.luna
ORDER BY l.luna;
```

Pe medici:

```sql
SELECT l.medic_id, m.nume || ' ' || m.prenume AS medic, count(DISTINCT l.factura_id)::int AS nr_facturi,
       sum(l.valoare) AS total,
       round(100.0 * sum(l.valoare) / nullif(sum(sum(l.valoare)) OVER (), 0), 1) AS procent
FROM v_linii_venit l
JOIN medici m ON m.id = l.medic_id
WHERE l.zi_plata BETWEEN $1 AND $2
GROUP BY l.medic_id, m.nume, m.prenume
ORDER BY total DESC;
```

Pe categorii:

```sql
SELECT categorie, sum(valoare) AS total,
       round(100.0 * sum(valoare) / nullif(sum(sum(valoare)) OVER (), 0), 1) AS procent
FROM v_linii_venit
WHERE zi_plata BETWEEN $1 AND $2
GROUP BY categorie
ORDER BY total DESC;
```

Pe metode de plată:

```sql
SELECT metoda_plata, sum(total) AS total, count(*)::int AS nr_facturi
FROM facturi
WHERE status = 'platita' AND (data_platii AT TIME ZONE 'Europe/Bucharest')::date BETWEEN $1 AND $2
GROUP BY metoda_plata
ORDER BY total DESC;
```

Control de consistență (în testul e2e): suma `peLuni.total` = `sumar.totalIncasat`.

### Ecran

- **Filtre:** interval de date + presetări („Luna curentă”, „Luna trecută”, „Ultimele 3 luni”, „Ultimele 6 luni”, „Anul curent”).
- **KPI-uri:** total încasat (cu variația față de perioada anterioară, săgeată verde/roșie), număr facturi plătite, valoarea medie a unei facturi.
- **Grafic principal:** bare verticale pe luni (`BarChart`), etichete „nov. 2026”.
- **Pe medici:** bare orizontale + tabel (medic, facturi, total, procent).
- **Pe categorii:** grafic inel (`PieChart` cu `innerRadius`) + tabel cu etichetele din `@vetcare/shared`.
- **Pe metode de plată:** tabel mic.
- **Export CSV:** un fișier per tabel (`incasari_luni_…`, `incasari_medici_…`, `incasari_categorii_…`).

## R4. Ocuparea medicilor

**Întrebarea:** cât de încărcat e fiecare medic și cât se pierde prin anulări și neprezentări?
**Rută UI:** `/rapoarte/ocupare`. **Roluri:** A.

### API

`GET /api/rapoarte/ocupare?de=&pana=&medicId=` — implicit luna curentă (prima zi → ultima zi). `medicId` repetabil.

```ts
export interface OcupareDto {
  perioada: { de: string; pana: string };
  zileLucratoare: number;                 // luni–vineri din perioadă
  medici: Array<{
    medicId: number; medic: string; total: number; efectuate: number; programate: number;
    anulate: number; neprezentari: number; minuteOcupate: number;
    rataAnularePct: number | null; rataNeprezentarePct: number | null; gradOcuparePct: number | null;
  }>;
  peSaptamani: Array<{ saptamana: string; medicId: number; medic: string; total: number; efectuate: number; anulate: number }>;
  peZileSaptamana: Array<{ ziSaptamana: number; total: number }>;   // 1 = luni … 5 = vineri
}
```

### SQL

Pe medici (toți medicii activi, plus inactivii care au programări în perioadă):

```sql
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
ORDER BY m.nume, m.prenume;
```

Pe săptămâni (`saptamana` = data zilei de luni):

```sql
SELECT date_trunc('week', zi)::date AS saptamana, medic_id, medic,
       sum(total)::int AS total, sum(efectuate)::int AS efectuate, sum(anulate)::int AS anulate
FROM v_ocupare_medici
WHERE zi BETWEEN $1 AND $2 AND ($3::int[] IS NULL OR medic_id = ANY($3))
GROUP BY 1, 2, 3
ORDER BY 1, 3;
```

Pe zilele săptămânii:

```sql
SELECT extract(isodow FROM zi)::int AS zi_saptamana, sum(total)::int AS total
FROM v_ocupare_medici
WHERE zi BETWEEN $1 AND $2 AND ($3::int[] IS NULL OR medic_id = ANY($3))
GROUP BY 1
ORDER BY 1;
```

### Ecran

- **Filtre:** interval de date (implicit luna curentă), medici (`MultiSelect`).
- **Carduri per medic:** nume, `Progress` pentru gradul de ocupare (verde < 70%, portocaliu 70–90%, roșu > 90%), programări totale, rata anulărilor, rata neprezentărilor.
- **Grafic:** bare grupate pe săptămâni, o serie per medic (programări totale).
- **Grafic secundar:** bare pe zilele săptămânii (Luni … Vineri).
- **Tabel:** toate coloanele din `medici`, cu procente formatate („12,5%”).
- **Export CSV:** `ocupare_medici_…`.

## R5. Stoc și consum

**Întrebarea:** ce medicamente trebuie comandate și cât se consumă?
**Rută UI:** `/rapoarte/stoc`. **Roluri:** A R M.

### API

`GET /api/rapoarte/stoc?de=&pana=&stareStoc=&esteVaccin=` — perioada de consum implicită: ultimele 30 de zile (azi − 29 → azi).

```ts
export interface StocRaportDto {
  perioada: { de: string; pana: string };
  sumar: { critic: number; atentie: number; ok: number; valoareStoc: number; valoareConsum: number };
  items: Array<{
    medicamentId: number; denumire: string; forma: string | null; unitateMasura: string; esteVaccin: boolean;
    pretUnitar: number; stocCurent: number; stocMinim: number; stareStoc: StareStoc;
    consumPerioada: number; consumMediuZi: number; zileAcoperire: number | null;
    valoareStoc: number; valoareConsum: number; necesarComanda: number;
  }>;
}
```

`necesarComanda` = 0 pentru `ok`, altfel `ceil(max(2 × stocMinim − stocCurent, 0))` (aduce stocul la dublul minimului).

### SQL

```sql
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
ORDER BY CASE s.stare_stoc WHEN 'critic' THEN 0 WHEN 'atentie' THEN 1 ELSE 2 END, s.denumire;
```

Sumarul se calculează în serviciu din toate rândurile (fără filtrele `stareStoc` / `esteVaccin`, printr-o a doua rulare fără ele sau prin filtrare în memorie).

### Ecran

- **Filtre:** perioada de consum (presetări: 30 / 60 / 90 de zile), stare stoc, tip (Toate / Medicamente / Vaccinuri).
- **KPI-uri:** critice (roșu), atenție (portocaliu), valoarea stocului, valoarea consumului în perioadă.
- **Grafic:** top 10 după valoarea consumului, bare orizontale.
- **Tabel:** denumire (+ badge „Vaccin”), stoc curent cu unitatea, stoc minim, stare (badge), consum în perioadă, consum mediu pe zi, zile de acoperire („∞” dacă `null`), necesar de comandă; rândurile critice au fundal roșu deschis. Acțiune pe rând (A R): „Intrare în stoc” → modalul din M5.
- **Export CSV:** „Export necesar comandă” (doar `critic` + `atentie`: denumire, unitate, stoc, minim, necesar) și „Export tot”.

## R6. Statistici pe specii

**Întrebarea:** ce specii tratăm, cât de des, ce servicii cer și cât aduc?
**Rută UI:** `/rapoarte/specii`. **Roluri:** A M.

### API

`GET /api/rapoarte/specii?de=&pana=` — implicit ultimele 12 luni (azi − 1 an + 1 zi → azi).

```ts
export interface SpeciiRaportDto {
  perioada: { de: string; pana: string };
  totalConsultatii: number;
  specii: Array<{
    specieId: number; specie: string; pacientiActivi: number; consultatii: number;
    pacientiConsultati: number; venit: number; venitMediuConsultatie: number | null;
  }>;
  topServicii: Array<{ specieId: number; specie: string; serviciu: string; nr: number }>;  // max 5 per specie
}
```

### SQL

Pe specii:

```sql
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
ORDER BY consultatii DESC, s.denumire;
```

Top 5 servicii per specie:

```sql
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
ORDER BY specie, nr DESC;
```

### Ecran

- **Filtre:** interval de date (implicit ultimele 12 luni).
- **Grafic 1:** bare pe specii — consultații (o serie) și pacienți consultați (a doua serie).
- **Grafic 2:** inel cu venitul pe specii.
- **Tabel:** specie, pacienți activi, consultații, pacienți consultați, venit, venit mediu pe consultație.
- **Top servicii:** câte un card per specie (doar speciile cu consultații), cu lista numerotată a celor mai frecvente 5 servicii.
- **Export CSV:** `statistici_specii_…`.

## 7. Tabloul de bord (D)

**Rută UI:** `/`. **Roluri:** A R M, conținut diferit pe rol.

### API

`GET /api/rapoarte/tablou-de-bord`

```ts
export interface TabloDeBordDto {
  rol: Rol;
  indicatori: {
    programariAzi: number;              // azi, status ≠ anulata (medic: doar ale lui)
    programariRamaseAzi: number;        // azi, status = programata, data_ora >= now()
    consultatiiDeschise: number;        // medic: doar ale lui
    rapeluri7Zile: number;
    medicamenteCritice: number;
    facturiNeplatite: number;           // A R
    totalNeplatit: number;              // A R
    incasariLunaCurenta: number | null; // doar A
    incasariLunaAnterioara: number | null; // doar A
    consultatiiDeFacturat: number;      // A R: închise, fără factură activă
  };
  programariAzi: ProgramareDto[];       // A R: toate de azi; M: ale lui; sortate după oră
  consultatiiDeschise: ConsultatieListItemDto[]; // M: ale lui; A: toate; R: []  (max 10)
  incasariUltimele6Luni: Array<{ luna: string; total: number }> | null; // doar A
}
```

SQL pentru indicatori (filtrul de medic se adaugă pentru rolul `medic`):

```sql
SELECT
  (SELECT count(*) FROM programari
    WHERE (data_ora AT TIME ZONE 'Europe/Bucharest')::date = current_date AND status <> 'anulata')::int AS programari_azi,
  (SELECT count(*) FROM v_rapeluri WHERE data_rapel BETWEEN current_date AND current_date + 7)::int AS rapeluri_7_zile,
  (SELECT count(*) FROM v_stoc_medicamente WHERE stare_stoc = 'critic')::int AS medicamente_critice,
  (SELECT count(*) FROM facturi WHERE status = 'emisa')::int AS facturi_neplatite,
  (SELECT coalesce(sum(total), 0) FROM facturi WHERE status = 'emisa') AS total_neplatit,
  (SELECT count(*) FROM consultatii WHERE NOT inchisa)::int AS consultatii_deschise,
  (SELECT coalesce(sum(total), 0) FROM facturi
    WHERE status = 'platita' AND date_trunc('month', data_platii) = date_trunc('month', now())) AS incasari_luna;
```

`incasariUltimele6Luni` refolosește interogarea „pe luni” din R3.

### Ecran pe roluri

| Element | Recepție | Medic | Admin |
|---|---|---|---|
| Salut („Bună dimineața/ziua/seara, {nume}”) + data de azi | ✓ | ✓ | ✓ |
| KPI: programări azi (rămase / total) | ✓ | ✓ (ale lui) | ✓ |
| KPI: rapeluri în 7 zile → link R2 | ✓ | ✓ | ✓ |
| KPI: facturi neplătite (număr + sumă) → link M9 filtrat | ✓ | | ✓ |
| KPI: consultații de facturat → link M9 „De emis” | ✓ | | ✓ |
| KPI: medicamente critice → link R5 filtrat | ✓ | ✓ | ✓ |
| KPI: încasări luna curentă (+ variație față de luna trecută) | | | ✓ |
| Lista programărilor de azi (ora, animal, proprietar, medic, motiv, status) | ✓, cu acțiuni | ✓, cu „Începe consultația” | ✓ |
| Consultațiile mele deschise | | ✓ | (toate) |
| Grafic încasări ultimele 6 luni | | | ✓ |
| Acțiuni rapide: „Programare nouă”, „Proprietar nou” | ✓ | | ✓ |
| Acțiune rapidă: „Consultație de urgență” | | ✓ | ✓ |

Datele se reîncarcă la fiecare 60 de secunde (`refetchInterval`).

## 8. Documente PDF (backend, pdfmake)

`PdfService` (modulul `pdf`) construiește documentele și întoarce un `Buffer`. Configurare verificată cu `pdfmake` 0.2.x (diacriticele românești se afișează corect cu fontul Roboto inclus):

```ts
import PdfPrinter from 'pdfmake';
import * as vfsModule from 'pdfmake/build/vfs_fonts';

const vfs = (vfsModule as any).pdfMake?.vfs ?? vfsModule; // 0.2.x exportă direct vfs
const font = (name: string) => Buffer.from(vfs[name], 'base64');
const printer = new PdfPrinter({
  Roboto: {
    normal: font('Roboto-Regular.ttf'), bold: font('Roboto-Medium.ttf'),
    italics: font('Roboto-Italic.ttf'), bolditalics: font('Roboto-MediumItalic.ttf'),
  },
});
// const doc = printer.createPdfKitDocument(definition); colectezi 'data' până la 'end'
```

(`any` e permis doar aici, cu un comentariu `// eslint-disable-next-line` explicativ.)

Elemente comune: format A4, margini 40 pt, font Roboto 10 pt; antet cu numele clinicii (bold, 14 pt), adresa, telefonul și emailul (din `clinica.config.ts`); subsol cu „Generat la {DD.MM.YYYY HH:mm} de {numeComplet}” la stânga și „Pagina {x} din {y}” la dreapta. Răspunsul HTTP: `Content-Type: application/pdf`, `Content-Disposition: attachment; filename="…"`.

### 8.1 Fișa pacientului

1. Titlu „FIȘA PACIENTULUI”.
2. Două coloane: **Pacient** (nume, specie, rasă, sex, data nașterii și vârsta, culoare, microcip, sterilizat) și **Proprietar** (nume, telefon, email, adresă).
3. **Vaccinări:** tabel vaccin, data administrării, rapel, serie lot, „externă”.
4. **Istoric consultații** (cronologic descrescător): pentru fiecare, un bloc cu data și medicul (bold), greutate, temperatură, anamneză, diagnostic, servicii, prescripții (medicament, cantitate, doză, durată, eliberat/rețetă), recomandări; linie separatoare.
5. Dacă nu există consultații: „Nu există consultații înregistrate.”

### 8.2 Factura

1. Titlu „FACTURĂ” + numărul, data emiterii; în dreapta, statusul (pentru `anulata`: „ANULATĂ” cu roșu și motivul; pentru `platita`: „PLĂTITĂ — {metoda} — {data}”).
2. **Furnizor:** datele clinicii. **Client:** proprietarul (nume, telefon, adresă). **Pacient:** animal, specie. **Medic.**
3. Tabel linii: Nr., Denumire, U.M., Cantitate, Preț unitar (lei), Valoare (lei); întâi serviciile, apoi medicamentele eliberate.
4. Total (bold, aliniat dreapta).
5. Mențiune: „Document intern, fără valoare fiscală. Prețurile includ TVA.”

## 9. Export CSV (frontend)

Exportul CSV se face în browser, din datele deja încărcate, cu `utils/csv.ts`:

- Separator `;` (Excel în română), terminator de linie `\r\n`, codare UTF-8 **cu BOM** (`﻿`) ca diacriticele să apară corect în Excel.
- Valorile cu `;`, `"` sau linie nouă se pun între ghilimele, iar ghilimelele interne se dublează.
- Antetele de coloană sunt în română, ca în tabelul de pe ecran.
- Numerele cu virgulă zecimală, fără separator de mii (`1234,50`); datele `DD.MM.YYYY`; valorile booleene „Da” / „Nu”; etichetele enumerărilor din `@vetcare/shared`.
- Numele fișierului: `<raport>_<AAAA-LL-ZZ>.csv` (data de azi).
- Semnătura: `exportCsv<T>(filename: string, columns: Array<{ header: string; value: (row: T) => string | number | boolean | null }>, rows: T[]): void`.
