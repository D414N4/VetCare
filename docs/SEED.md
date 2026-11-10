# VetCare — Datele demonstrative (seed)

Seed-ul populează baza cu aproximativ 6 luni de activitate realistă, ca toate machetele și rapoartele să arate date la prezentare. Se rulează cu `pnpm db:reset` (bază goală → migrări → seed) sau `pnpm db:seed` (doar pe o bază migrată și goală; altfel se oprește cu mesajul „Baza de date conține deja date. Folosiți pnpm db:reset.”).

## 1. Principii

- **Determinist:** `faker.seed(2026)` și un singur generator de numere aleatoare pentru tot scriptul; două rulări în aceeași zi produc aceleași date.
- **Relativ la ziua rulării:** `AZI` = data curentă în `Europe/Bucharest`. Istoricul acoperă `AZI − 6 luni` → `AZI`, iar programările viitoare `AZI + 1` → `AZI + 30 de zile`. Astfel, demo-ul are mereu programări „azi” și rapeluri „în curând”.
- **Respectă toate constrângerile** din `docs/schema.sql` și regulile BR-xx (fără suprapuneri, stoc ≥ 0, prețuri înghețate, facturi consistente).
- **Fără date reale:** numele sunt generate din liste, emailurile folosesc domeniul `exemplu.ro`, telefoanele sunt aleatoare.
- **Rapid:** inserări în loturi (`insert().values([...])` câte 500), totul într-o singură tranzacție, sub 30 de secunde.
- Scriptul afișează la final un rezumat (numărul de rânduri per tabelă) și conturile demo.
- Structură: `seed/data/*.ts` (listele fixe de mai jos) și `seed/generators/*.ts` (câte un generator per entitate, în ordinea secțiunilor).
- Seed-ul inserează prin TypeORM, **fără** să treacă prin serviciile NestJS; scade stocul doar la final (§8).

## 2. Conturi demo

| Email | Parolă | Rol | Medic |
|---|---|---|---|
| `admin@vetcare.ro` | `Admin123!` | admin | — |
| `receptie@vetcare.ro` | `Receptie123!` | receptie | — |
| `receptie2@vetcare.ro` | `Receptie123!` | receptie | — |
| `ana.popescu@vetcare.ro` | `Medic123!` | medic | Ana Popescu |
| `mihai.ionescu@vetcare.ro` | `Medic123!` | medic | Mihai Ionescu |
| `ioana.stan@vetcare.ro` | `Medic123!` | medic | Ioana Stan |
| `andrei.radu@vetcare.ro` | `Medic123!` | medic | Andrei Radu |
| `elena.dumitrescu@vetcare.ro` | `Medic123!` | medic, **inactiv** | Elena Dumitrescu (inactivă) |

Numele complete: „Administrator VetCare”, „Maria Enache” (recepție), „Cristina Lungu” (recepție 2), iar pentru medici „Dr. Prenume Nume”.

## 3. Nomenclatoare

### 3.1 Specii (cu ponderea în populația de animale)

| Specie | Pondere | Rase (listă pentru `rasa`) | Greutate (kg) |
|---|---|---|---|
| Câine | 50% | Metis, Labrador Retriever, Ciobănesc German, Golden Retriever, Bichon Maltez, Yorkshire Terrier, Beagle, Bulldog Francez, Husky Siberian, Cocker Spaniel, Ciobănesc Mioritic, Shih Tzu | 3–45 (după rasă: talie mică 3–10, mare 22–45) |
| Pisică | 38% | Europeană, British Shorthair, Persană, Maine Coon, Siameză, Ragdoll, Sfinx | 2,5–7 |
| Iepure | 5% | Pitic, Berbec, Angora | 1–3 |
| Hamster | 2% | Sirian, Pitic rusesc | 0,03–0,15 |
| Porcușor de Guineea | 2% | Comun, Abisinian | 0,7–1,4 |
| Pasăre | 2% | Peruș, Nimfă, Canar | 0,02–0,4 |
| Reptilă | 1% | Broască țestoasă, Agamă | 0,1–3 |

### 3.2 Medici

| Nume | Prenume | Specializare | Activ |
|---|---|---|---|
| Popescu | Ana | Medicină internă | da |
| Ionescu | Mihai | Chirurgie | da |
| Stan | Ioana | Dermatologie | da |
| Radu | Andrei | Medicină generală | da |
| Dumitrescu | Elena | Medicină generală | nu (a plecat din clinică acum 4 luni; are programări doar înainte de această dată) |

Telefon `07xx xxx xxx` aleator, email `prenume.nume@vetcare.ro`.

### 3.3 Servicii (26)

| Denumire | Categorie | Preț (lei) | Durată (min) |
|---|---|---|---|
| Consultație generală | consultatie | 150 | 30 |
| Consultație de control | consultatie | 80 | 15 |
| Consultație de urgență | consultatie | 250 | 30 |
| Consultație dermatologică | consultatie | 200 | 30 |
| Vaccinare | vaccinare | 80 | 15 |
| Deparazitare internă | ingrijire | 40 | 15 |
| Deparazitare externă | ingrijire | 40 | 15 |
| Tăiat gheare | ingrijire | 40 | 15 |
| Toaletare | ingrijire | 150 | 60 |
| Hemoleucogramă | analize | 90 | 15 |
| Biochimie sanguină (12 parametri) | analize | 180 | 15 |
| Test rapid FIV/FeLV | analize | 150 | 15 |
| Examen coproparazitologic | analize | 70 | 15 |
| Sumar de urină | analize | 60 | 15 |
| Ecografie abdominală | imagistica | 200 | 30 |
| Radiografie (o incidență) | imagistica | 150 | 15 |
| Anestezie generală | chirurgie | 250 | 30 |
| Sterilizare pisică | chirurgie | 450 | 60 |
| Sterilizare cățea | chirurgie | 750 | 90 |
| Castrare motan | chirurgie | 250 | 45 |
| Castrare câine | chirurgie | 500 | 60 |
| Sutură plagă | chirurgie | 200 | 30 |
| Detartraj ultrasonic | stomatologie | 350 | 60 |
| Extracție dentară | stomatologie | 150 | 30 |
| Microcipare | altele | 120 | 15 |
| Fluidoterapie | altele | 100 | 60 |

Un serviciu suplimentar inactiv: „Eliberare pașaport (vechi)” — `altele`, 100 lei, `activ = false`.

### 3.4 Medicamente (23)

| Denumire | Vaccin | Formă | U.M. | Preț unitar (lei) | Stoc minim | Specii |
|---|---|---|---|---|---|---|
| Nobivac DHPPi | da | doză vaccin | doză | 55 | 10 | Câine |
| Nobivac L4 | da | doză vaccin | doză | 50 | 10 | Câine |
| Nobivac Rabies | da | doză vaccin | doză | 40 | 10 | Câine, Pisică |
| Eurican DAPPi-L | da | doză vaccin | doză | 60 | 5 | Câine |
| Purevax RCPCh | da | doză vaccin | doză | 65 | 8 | Pisică |
| Purevax Rabies | da | doză vaccin | doză | 55 | 6 | Pisică |
| Versifel FeLV | da | doză vaccin | doză | 70 | 4 | Pisică |
| Nobivac Myxo-RHD | da | doză vaccin | doză | 85 | 3 | Iepure |
| Amoxicilină + acid clavulanic 250 mg | nu | comprimate | buc | 3,50 | 50 | toate |
| Metronidazol 250 mg | nu | comprimate | buc | 1,20 | 40 | Câine, Pisică |
| Enrofloxacină 50 mg | nu | comprimate | buc | 2,80 | 30 | toate |
| Meloxicam 1,5 mg/ml | nu | suspensie | ml | 1,80 | 100 | Câine, Pisică |
| Prednisolon 5 mg | nu | comprimate | buc | 0,90 | 40 | Câine, Pisică |
| Omeprazol 10 mg | nu | capsule | buc | 1,50 | 30 | Câine, Pisică |
| Cerenia 16 mg | nu | comprimate | buc | 9,50 | 10 | Câine, Pisică |
| Gabapentin 100 mg | nu | capsule | buc | 2,20 | 20 | Câine, Pisică |
| Drontal Plus | nu | comprimate | buc | 14 | 20 | Câine |
| Milbemax pisică | nu | comprimate | buc | 22 | 10 | Pisică |
| Bravecto 500 mg | nu | comprimate | buc | 145 | 5 | Câine |
| Frontline Spot-on | nu | pipetă spot-on | pipetă | 38 | 10 | Câine, Pisică |
| Otomax picături auriculare | nu | picături | flacon | 75 | 3 | Câine, Pisică |
| Ser fiziologic 500 ml | nu | soluție injectabilă | flacon | 12 | 10 | toate |
| Synulox injectabil | nu | soluție injectabilă | ml | 6,50 | 50 | Câine, Pisică |

Coloana „Specii” e doar pentru generator (ce i se poate prescrie sau administra fiecărei specii); nu se salvează.

## 4. Proprietari și animale

- **Proprietari: 300.** Nume și prenume din liste proprii de minim 60 de nume de familie românești (Popa, Popescu, Ionescu, Constantin, Stan, Dumitru, Gheorghe, Matei, Ciobanu, Rusu, Marin, Mihai, Toma, Florea, Munteanu, Lazăr, Stoica, Moldovan, Barbu, Dinu, …) și 60 de prenume (30 feminine, 30 masculine: Maria, Elena, Ioana, Andreea, Alexandra, Ana, Cristina, Gabriela, … / Andrei, Alexandru, Mihai, Ion, Gabriel, Ștefan, Vlad, Cristian, …).
- Telefon unic `07` + 8 cifre; email pentru 60%: `prenume.nume<n>@exemplu.ro` fără diacritice, litere mici; adresă pentru 80%: `{stradă din faker.ro} nr. {1–120}, Sector {1–6}, București` (10% în Ilfov: Voluntari, Otopeni, Chiajna, Pantelimon, Bragadiru); observații pentru 5% („Preferă să fie contactat după ora 17.”, „Plătește de obicei cu cardul.”).
- `creat_la` distribuit pe ultimele 6 luni (40% mai vechi de 6 luni: `creat_la` = `AZI − 6 luni`).
- 8 proprietari inactivi (fără programări viitoare).
- **Animale: ~450.** Fiecare proprietar are 1 animal (65%), 2 (25%) sau 3 (10%). Specia după ponderile din §3.1, rasa din listă, sexul 50/50, data nașterii între 3 luni și 16 ani în urmă (câini și pisici), 3 luni – 6 ani (rozătoare, păsări), culoarea dintr-o listă („negru”, „alb”, „maro”, „tărcat”, „roșcat”, „gri”, „tricolor”, „alb cu negru”).
- Nume din listă de minim 80 (Rex, Max, Luna, Bella, Tom, Mița, Pufi, Azor, Lola, Coco, Bubu, Grivei, Tigrișor, Nero, Rocky, Daisy, Simba, Oscar, Kira, Zara, …).
- Microcip pentru 70% dintre câini și pisici: `642` + 12 cifre, unic. Sterilizat pentru 45% dintre câinii și pisicile peste 1 an.
- Observații pentru 6% („Alergic la penicilină.”, „Agresiv la manipulare, necesită botniță.”, „Diabetic, sub tratament.”, „Foarte anxios.”).
- 12 animale inactive (decedate sau mutate), fără programări viitoare.

## 5. Programări

### 5.1 Algoritm

Pentru fiecare zi lucrătoare (luni–vineri) din `AZI − 6 luni` → `AZI + 30 de zile` și pentru fiecare medic activ în acea zi (Elena Dumitrescu doar până la `AZI − 4 luni`):

1. Cursorul pornește la 09:00.
2. Cât timp cursorul e înainte de 17:00:
   - Pauză aleatoare: 0 sloturi de 15 min (40%), 1–2 (35%), 3–6 (25%). Pentru zilele viitoare, pauzele cresc cu distanța față de azi (ocupare de ~60% mâine, ~20% peste 30 de zile).
   - Se alege motivul (§5.2) și durata lui; dacă programarea ar depăși 17:00, ziua se încheie.
   - Se alege un animal activ (la data respectivă) care nu are altă programare în aceeași zi; animalele cu programări anterioare au o pondere dublă (pacienți recurenți).
   - Se adaugă programarea și cursorul avansează cu durata ei.
3. Ținta pentru trecut: în medie 4–5 programări pe medic pe zi, adică ~2.500 de programări în istoric și ~250 în viitor.

### 5.2 Motive

| Motiv (text) | Pondere | Durată (min) | Specii | Medic preferat |
|---|---|---|---|---|
| Consultație | 33% | 30 | toate | oricine |
| Control | 18% | 15 | toate | același medic ca la vizita anterioară, dacă există |
| Vaccinare | 18% | 15 | Câine, Pisică, Iepure | oricine |
| Deparazitare | 7% | 15 | Câine, Pisică | oricine |
| Analize | 8% | 30 | toate | oricine |
| Problemă dermatologică | 5% | 30 | Câine, Pisică | Ioana Stan (80%) |
| Intervenție chirurgicală | 6% | 60–90 (după serviciu) | Câine, Pisică | Mihai Ionescu (80%) |
| Detartraj | 3% | 60 | Câine, Pisică | Mihai Ionescu |
| Toaletare | 2% | 60 | Câine, Pisică, Iepure | oricine |

### 5.3 Statusuri

- Trecut (înainte de azi): `efectuata` 85%, `anulata` 9%, `neprezentat` 6%.
- Azi: programările care au început deja → `efectuata` (90%) sau `neprezentat`; cele viitoare → `programata`.
- Viitor: `programata` 95%, `anulata` 5%.
- `creat_de` = unul dintre conturile de recepție; `creat_la` = cu 1–14 zile înainte de programare (dar nu în viitor).

## 6. Consultații și liniile lor

### 6.1 Consultații

- Câte una pentru fiecare programare `efectuata`: `data_ora` = ora programării, același animal și medic.
- **Urgențe:** în plus, ~40 de consultații fără programare (motiv „Urgență”), la ore aleatoare din program, cu serviciul „Consultație de urgență” și, la 50%, „Fluidoterapie”.
- Greutatea după specie și rasă (§3.1), cu variație ±5% între vizitele aceluiași animal; temperatura 37,5–39,3 °C (8% febrile: 39,6–40,5).
- Anamneza, diagnosticul și recomandările din liste pe motive, de exemplu:

| Motiv | Diagnostice posibile | Recomandări |
|---|---|---|
| Consultație | Otită externă; Gastroenterită acută; Conjunctivită; Infecție urinară; Șchiopătură membrul posterior; Tuse de canisa; Rinotraheită felină; Obezitate; Plagă superficială; Alergie alimentară | Tratament conform prescripției, control peste 7 zile; Dietă ușoară 3 zile; Repaus, evitarea efortului |
| Control | Evoluție favorabilă; Vindecare completă; Ameliorare parțială, se continuă tratamentul | Se continuă tratamentul încă 5 zile; Fără recomandări suplimentare |
| Vaccinare | Stare generală bună, apt pentru vaccinare | Rapel conform carnetului de vaccinări |
| Deparazitare | Parazitoză intestinală; Stare generală bună, deparazitare profilactică | Repetarea deparazitării peste 3 luni |
| Analize | Analize în limite normale; Insuficiență renală cronică, stadiul II; Anemie ușoară | Reevaluare peste 30 de zile; Dietă renală |
| Problemă dermatologică | Dermatită alergică; Dermatofitoză; Piodermită superficială | Șampon medicamentos de 2 ori pe săptămână |
| Intervenție chirurgicală / Detartraj | Intervenție fără complicații | Guler de protecție 10 zile; Control la 7 zile pentru scoaterea firelor |
| Toaletare | Stare generală bună | — |
| Urgență | Intoxicație alimentară; Traumatism; Deshidratare severă | Monitorizare 24 de ore; Revenire imediată dacă starea se agravează |

### 6.2 Servicii prestate

`pret_aplicat` = prețul din catalog. Pe motive:

| Motiv | Servicii |
|---|---|
| Consultație | Consultație generală; + 30%: una sau două dintre Hemoleucogramă, Biochimie, Ecografie, Radiografie |
| Control | Consultație de control |
| Vaccinare | Vaccinare; + 30%: Consultație de control; + 10% (dacă animalul nu are microcip și e câine/pisică): Microcipare (și se completează microcipul animalului) |
| Deparazitare | Deparazitare internă; + 50%: Deparazitare externă |
| Analize | Hemoleucogramă + Biochimie; pisici + 40%: Test rapid FIV/FeLV; + 20%: Examen coproparazitologic sau Sumar de urină |
| Problemă dermatologică | Consultație dermatologică |
| Intervenție chirurgicală | Anestezie generală + sterilizare/castrare după specie și sex (sau, la 20%, Sutură plagă); animalul devine `sterilizat = true` |
| Detartraj | Anestezie generală + Detartraj ultrasonic; + 25%: Extracție dentară ×1–3 |
| Toaletare | Toaletare; + 50%: Tăiat gheare |

### 6.3 Prescripții

- Consultație 60%, Control 20%, Problemă dermatologică 80%, Intervenție chirurgicală și Detartraj 100%, Deparazitare 100%, Urgență 70%.
- 1–2 medicamente potrivite speciei (§3.4, coloana Specii), de exemplu antibiotic + antiinflamator după chirurgie, Drontal Plus / Milbemax / Bravecto la deparazitare.
- `cantitate` realistă: comprimate 5–20 (multiplu de 1), suspensie 5–20 ml, pipetă / flacon 1, Bravecto 1; `doza` din listă („1 cp la 12 ore”, „1 cp pe zi”, „0,1 ml/kg pe zi”, „1 pipetă”, „3 picături în fiecare ureche de 2 ori pe zi”); `durata_zile` 3–14 (fără durată pentru doză unică).
- `eliberat = true` la 80%; `pret_aplicat` = prețul din catalog.

### 6.4 Vaccinări

- **În clinică:** la fiecare consultație cu motivul „Vaccinare”, 1 vaccin (30%: 2) potrivit speciei; `data_administrarii` = ziua consultației; `data_rapel` = +1 an, sau +21 de zile dacă animalul are sub 4 luni; `serie_lot` aleatoare (`A` + 6 cifre).
- **Externe (istoric):** pentru 35% dintre câini și pisici, o vaccinare externă cu `data_administrarii` între `AZI − 380` și `AZI − 330` de zile și `data_rapel` = +1 an, `observatii` = „Administrat la Clinica {nume aleator}”. Astfel, multe rapeluri cad în ±35 de zile față de azi (R2 are date), iar unele sunt deja restante.
- În plus, ~20 de vaccinări externe recente (ultimele 6 luni) pentru animale noi în clinică.

### 6.5 Închiderea consultațiilor

- Toate consultațiile dinaintea zilei de azi sunt închise (`inchisa = true`, `data_inchiderii` = `data_ora` + durata programării).
- Din consultațiile de azi, 50% rămân deschise (pentru demo-ul medicului).

## 7. Facturi

1. Doar consultațiile închise se facturează: cele mai vechi de 2 zile în proporție de 99%; cele închise ieri și azi în proporție de 60% (restul apar la „De emis”).
2. `data_emiterii` = `data_inchiderii` + 2–10 minute; `total` conform BR-41.
3. Plata:
   - Facturi mai vechi de 3 zile: `platita` 98%, restul rămân `emisa` (neîncasate).
   - Facturi din ultimele 3 zile: `platita` 70%, restul `emisa`.
   - `metoda_plata`: card 55%, numerar 40%, transfer 5%; `data_platii` = `data_emiterii` + 1–10 minute (transfer: + 1–5 zile, dar nu în viitor).
4. **Anulări:** 6 facturi plătite din istoric devin `anulata` cu motivul „Servicii introduse greșit” sau „Client facturat greșit”; pentru fiecare se emite imediat o factură nouă, plătită, pentru aceeași consultație.
5. **Numerotare:** după generare, toate facturile se sortează după `data_emiterii` și primesc numerele `VC-{AAAA}-{NNNNNN}` în ordine (BR-42); la final, `SELECT setval('facturi_numar_seq', <numărul de facturi>)`.

## 8. Stocul final

După generarea tuturor liniilor, `stoc_curent` se setează direct (nu se scade pas cu pas):

- Implicit: `round(stoc_minim × aleator(1,8 ; 4))`, iar pentru medicamentele cu U.M. `buc` sau `ml`, rotunjit la multiplu de 10.
- **Critic** (`stoc_curent < stoc_minim`): Nobivac L4 = 3, Cerenia 16 mg = 4, Otomax picături auriculare = 1.
- **Atenție** (`stoc_minim ≤ stoc_curent < 1,5 × stoc_minim`): Purevax Rabies = 7, Gabapentin 100 mg = 24, Ser fiziologic 500 ml = 12.
- Medicamentele din scenariul de demo (`docs/BRIEF.md` §9.3) au stoc suficient: Purevax RCPCh ≥ 20, Meloxicam ≥ 300 ml.

## 9. Verificare

După `pnpm db:reset`, interogările de mai jos trebuie să dea valori în intervalele indicate:

```sql
SELECT 'proprietari' t, count(*) FROM proprietari                       -- 300
UNION ALL SELECT 'animale', count(*) FROM animale                       -- 420–480
UNION ALL SELECT 'programari', count(*) FROM programari                 -- 2.400–3.300
UNION ALL SELECT 'consultatii', count(*) FROM consultatii               -- 1.900–2.700
UNION ALL SELECT 'servicii_prestate', count(*) FROM servicii_prestate   -- 2.600–4.300
UNION ALL SELECT 'prescriptii', count(*) FROM prescriptii               -- 1.100–2.400
UNION ALL SELECT 'vaccinari', count(*) FROM vaccinari                   -- 450–850
UNION ALL SELECT 'facturi', count(*) FROM facturi;                      -- 1.850–2.700

SELECT count(*) FROM programari
WHERE (data_ora AT TIME ZONE 'Europe/Bucharest')::date = current_date;  -- ≥ 10 (în zilele lucrătoare)

SELECT count(*) FROM v_rapeluri
WHERE data_rapel BETWEEN current_date AND current_date + 30;            -- ≥ 25

SELECT count(*) FROM v_rapeluri
WHERE data_rapel BETWEEN current_date - 90 AND current_date - 1;        -- ≥ 5

SELECT stare_stoc, count(*) FROM v_stoc_medicamente GROUP BY 1;          -- critic 3, atentie 3

SELECT status, count(*) FROM facturi GROUP BY 1;                         -- anulata 6, emisa ≥ 5

SELECT count(*) FROM facturi f                                           -- 0 (totaluri consistente)
WHERE f.status = 'platita'
  AND f.total <> (SELECT coalesce(sum(valoare), 0) FROM v_linii_venit l WHERE l.factura_id = f.id);

SELECT count(*) FROM consultatii WHERE NOT inchisa;                      -- ≥ 1 în zilele lucrătoare
```

Dacă `pnpm db:reset` rulează într-un weekend, verificările „azi” pot fi 0; restul trebuie să treacă.
