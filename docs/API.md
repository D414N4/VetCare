# VetCare — Specificația API

Toate rutele au prefixul `/api`. Toate cer header-ul `Authorization: Bearer <token>`, cu excepția `POST /api/auth/login` și `GET /api/health`. Convențiile generale (erori, paginare, timp, bani) sunt în `docs/BRIEF.md` §5; regulile BR-xx în `docs/BRIEF.md` §7; rapoartele în `docs/RAPOARTE.md`.

Coloana „Roluri” folosește `A` = admin, `R` = recepție, `M` = medic.

Tipurile de răspuns de mai jos se copiază în `packages/shared/src/api-types.ts` și sunt folosite de frontend.

## 1. Tipuri comune

```ts
export interface Paginated<T> { items: T[]; total: number; page: number; pageSize: number; }

// Referințe scurte, incluse în răspunsurile altor resurse
export interface ProprietarRef { id: number; nume: string; prenume: string; telefon: string; }
export interface AnimalRef { id: number; nume: string; specie: string; }
export interface MedicRef { id: number; nume: string; prenume: string; }
export interface UtilizatorRef { id: number; numeComplet: string; }
export interface FacturaRef { id: number; numar: string; status: StatusFactura; total: number; }
```

Parametri comuni pentru liste paginate: `page`, `pageSize`, `sort`, `order`, `search` (`docs/BRIEF.md` §5.6). Pentru filtre pe perioadă: `de`, `pana` (`YYYY-MM-DD`, inclusive). Parametrul `activ` acceptă `true` (implicit), `false` sau `toate`.

În controllere, rutele fixe (`/optiuni`, `/lista`, `/intervale-libere`, `/de-emis`) se declară **înaintea** rutei `/:id`, iar `:id` se validează cu `ParseIntPipe` (altfel 400 „Identificator invalid.”).

Endpoint-urile `GET /api/<resursa>/optiuni` întorc liste scurte, nepaginate, doar cu înregistrări active, pentru selectoare (`{ id, eticheta, ...câmpuri utile }[]`).

## 2. Sistem

| Metodă | Rută | Roluri | Descriere |
|---|---|---|---|
| GET | `/health` | public | `{ status: 'ok', db: 'ok' \| 'error' }` |

## 3. Autentificare — `auth`

| Metodă | Rută | Roluri | Cerere | Răspuns |
|---|---|---|---|---|
| POST | `/auth/login` | public | `{ email, parola }` | `{ accessToken: string, utilizator: UtilizatorDto }` |
| GET | `/auth/me` | A R M | — | `UtilizatorDto` |
| POST | `/auth/schimba-parola` | A R M | `{ parolaCurenta, parolaNoua }` | 204 |

- Payload JWT: `{ sub: id, email, rol, medicId }`. `JwtAuthGuard` verifică token-ul și apoi că utilizatorul există și e activ (o interogare per cerere e acceptabilă).
- Login: email normalizat (trim + litere mici); parolă greșită sau email inexistent → 401 „Email sau parolă incorecte.”; cont inactiv → 403 „Contul este dezactivat.” (BR-63).
- Schimbarea parolei: `parolaCurenta` greșită → 400 „Parola curentă este incorectă.”; `parolaNoua` respectă BR-62 și diferă de cea curentă.

## 4. Utilizatori — `utilizatori` (M10)

```ts
export interface UtilizatorDto {
  id: number; email: string; numeComplet: string; rol: Rol;
  medicId: number | null; medic: MedicRef | null; activ: boolean; creatLa: string;
}
```

| Metodă | Rută | Roluri | Descriere |
|---|---|---|---|
| GET | `/utilizatori` | A | Paginat. Filtre: `search` (email, numeComplet), `rol`, `activ`. Sort: `numeComplet` (implicit), `email`, `rol`, `creatLa`. |
| GET | `/utilizatori/:id` | A | `UtilizatorDto` |
| POST | `/utilizatori` | A | Creare. 201 + `UtilizatorDto` |
| PATCH | `/utilizatori/:id` | A | Modificare parțială |
| POST | `/utilizatori/:id/reseteaza-parola` | A | `{ parolaNoua }` → 204 |

Câmpuri:

| Câmp | Creare | Modificare | Validare |
|---|---|---|---|
| `email` | obligatoriu | da | email, ≤ 120, unic (BR-60) |
| `numeComplet` | obligatoriu | da | 3–120 |
| `rol` | obligatoriu | da | `admin` \| `receptie` \| `medic`; BR-64 |
| `medicId` | obligatoriu dacă `rol = medic`, interzis altfel | da | BR-61 |
| `parola` | obligatoriu | — | BR-62 |
| `activ` | — | da | BR-64 |

## 5. Specii — `specii` (M10)

```ts
export interface SpecieDto { id: number; denumire: string; nrAnimale: number; }
```

| Metodă | Rută | Roluri | Descriere |
|---|---|---|---|
| GET | `/specii` | A R M | Toate, sortate după denumire (nepaginat), cu `nrAnimale` |
| POST | `/specii` | A | `{ denumire }` (2–50, unic) |
| PATCH | `/specii/:id` | A | `{ denumire }` |
| DELETE | `/specii/:id` | A | 204; 409 dacă are animale (BR-07) |

## 6. Proprietari — `proprietari` (M1)

```ts
export interface ProprietarDto {
  id: number; nume: string; prenume: string; telefon: string; email: string | null;
  adresa: string | null; observatii: string | null; activ: boolean; creatLa: string; nrAnimale: number;
}
export interface ProprietarDetaliuDto extends ProprietarDto { animale: AnimalDto[]; }
```

| Metodă | Rută | Roluri | Descriere |
|---|---|---|---|
| GET | `/proprietari` | A R M | Paginat. `search` pe nume, prenume, telefon (fără spații), email, numele animalelor. Filtru `activ`. Sort: `nume` (implicit, apoi prenume), `creatLa`, `nrAnimale`. |
| GET | `/proprietari/optiuni` | A R M | `?search=` obligatoriu (min 2 caractere), max 20 rezultate: `{ id, eticheta: 'Nume Prenume — 07xx xxx xxx' }[]` |
| GET | `/proprietari/:id` | A R M | `ProprietarDetaliuDto` (toate animalele, inclusiv inactive) |
| POST | `/proprietari` | A R | Creare |
| PATCH | `/proprietari/:id` | A R | Modificare parțială; `activ: false` aplică BR-05 |
| DELETE | `/proprietari/:id` | A R | 204 doar fără animale; altfel 409 (BR-04) |

Câmpuri (creare: `nume`, `prenume`, `telefon` obligatorii): `nume`, `prenume` (2–60), `telefon` (salvat fără spații), `email` (opțional), `adresa` (≤ 255), `observatii` (≤ 2000), `activ` (doar la modificare). Validări: `docs/BRIEF.md` §5.5.

## 7. Animale — `animale` (M2)

```ts
export interface AnimalDto {
  id: number; nume: string; specieId: number; specie: string; rasa: string | null; sex: Sex;
  dataNasterii: string | null; culoare: string | null; microcip: string | null; sterilizat: boolean;
  activ: boolean; observatii: string | null; proprietarId: number; proprietar: ProprietarRef; creatLa: string;
}
```

| Metodă | Rută | Roluri | Descriere |
|---|---|---|---|
| GET | `/animale` | A R M | Paginat. `search` pe nume animal, microcip, nume/prenume/telefon proprietar. Filtre: `specieId`, `proprietarId`, `activ`. Sort: `nume` (implicit), `specie`, `proprietar`, `dataNasterii`, `creatLa`. |
| GET | `/animale/optiuni` | A R M | `?search=` (min 2), max 20: `{ id, eticheta: 'Rex (Câine) — Popescu Ion', proprietarId }[]` |
| GET | `/animale/:id` | A R M | `AnimalDto` |
| POST | `/animale` | A R | Creare |
| PATCH | `/animale/:id` | A R | Modificare parțială; `activ: false` aplică BR-05 |
| DELETE | `/animale/:id` | A R | 204 doar fără programări, consultații și vaccinări; altfel 409 |

Câmpuri (creare: `proprietarId`, `specieId`, `nume`, `sex` obligatorii): `proprietarId` (proprietar activ), `specieId`, `nume` (1–60), `rasa` (≤ 80), `sex` (`M` \| `F`), `dataNasterii` (`YYYY-MM-DD`, BR-03), `culoare` (≤ 60), `microcip` (BR-02), `sterilizat` (implicit `false`), `observatii` (≤ 2000), `activ`.

Fișa pacientului (R1) și PDF-ul ei: `docs/RAPOARTE.md`.

## 8. Medici — `medici` (M3)

```ts
export interface MedicDto {
  id: number; nume: string; prenume: string; specializare: string | null;
  telefon: string | null; email: string | null; activ: boolean; areCont: boolean;
}
```

| Metodă | Rută | Roluri | Descriere |
|---|---|---|---|
| GET | `/medici` | A R M | Paginat. `search` pe nume, prenume, specializare. Filtru `activ`. Sort: `nume` (implicit), `specializare`. |
| GET | `/medici/optiuni` | A R M | Toți medicii activi: `{ id, eticheta: 'Dr. Prenume Nume', specializare }[]`. Cu `?faraCont=true`, doar cei fără cont (pentru M10). |
| GET | `/medici/:id` | A R M | `MedicDto` |
| POST | `/medici` | A | `nume`, `prenume` obligatorii; `specializare` (≤ 100), `telefon`, `email` opționale |
| PATCH | `/medici/:id` | A | Modificare parțială; `activ: false` aplică BR-05 și dezactivează și contul asociat |

## 9. Servicii — `servicii` (M4)

```ts
export interface ServiciuDto {
  id: number; denumire: string; categorie: CategorieServiciu; pret: number; durataMin: number; activ: boolean;
}
```

| Metodă | Rută | Roluri | Descriere |
|---|---|---|---|
| GET | `/servicii` | A R M | Paginat. `search` pe denumire. Filtre: `categorie`, `activ`. Sort: `denumire` (implicit), `categorie`, `pret`. |
| GET | `/servicii/optiuni` | A R M | Toate active: `{ id, eticheta, categorie, pret }[]`, sortate după categorie și denumire |
| GET | `/servicii/:id` | A R M | `ServiciuDto` |
| POST | `/servicii` | A | `denumire` (3–120, unic), `categorie`, `pret` obligatorii; `durataMin` (15–480, multiplu de 15, implicit 30) |
| PATCH | `/servicii/:id` | A | Modificare parțială, inclusiv `activ` |

## 10. Medicamente — `medicamente` (M5)

```ts
export interface MedicamentDto {
  id: number; denumire: string; forma: string | null; unitateMasura: string; pretUnitar: number;
  stocCurent: number; stocMinim: number; esteVaccin: boolean; activ: boolean; stareStoc: StareStoc;
}
```

| Metodă | Rută | Roluri | Descriere |
|---|---|---|---|
| GET | `/medicamente` | A R M | Paginat. `search` pe denumire. Filtre: `esteVaccin` (`true`/`false`), `stareStoc`, `activ`. Sort: `denumire` (implicit), `stocCurent`, `pretUnitar`. |
| GET | `/medicamente/optiuni` | A R M | Active: `{ id, eticheta, unitateMasura, pretUnitar, stocCurent, esteVaccin }[]`; filtru `?esteVaccin=` |
| GET | `/medicamente/:id` | A R M | `MedicamentDto` |
| POST | `/medicamente` | A | `denumire` (3–120, unic), `unitateMasura` (1–20), `pretUnitar`, `esteVaccin` obligatorii; `forma` (≤ 40), `stocCurent` (inițial, ≥ 0, implicit 0), `stocMinim` (≥ 0, implicit 0) |
| PATCH | `/medicamente/:id` | A | Fără `stocCurent` (BR-51) |
| POST | `/medicamente/:id/intrare-stoc` | A R | `{ cantitate }` (> 0, ≤ 100000, 2 zecimale) → `MedicamentDto` |
| POST | `/medicamente/:id/ajustare-stoc` | A | `{ stocNou, motiv }` (`stocNou` ≥ 0; `motiv` 5–255, scris în log-ul aplicației) → `MedicamentDto` |

`stareStoc` se calculează ca în BR-52 (același calcul ca view-ul `v_stoc_medicamente`).

## 11. Programări — `programari` (M6)

```ts
export interface ProgramareDto {
  id: number; animalId: number; animal: AnimalRef; proprietar: ProprietarRef;
  medicId: number; medic: MedicRef; dataOra: string; dataOraSfarsit: string; durataMin: number;
  motiv: string; status: StatusProgramare; consultatieId: number | null;
  creatDe: UtilizatorRef | null; creatLa: string;
}
```

| Metodă | Rută | Roluri | Descriere |
|---|---|---|---|
| GET | `/programari` | A R M | Pentru calendar, **nepaginat**. `de`, `pana` obligatorii (max 62 de zile); filtre `medicId` (repetabil: `?medicId=1&medicId=2`), `animalId`, `status` (repetabil). Pentru rolul `medic`, `medicId` este forțat la medicul propriu. Sortat după `dataOra`. |
| GET | `/programari/lista` | A R M | Aceleași filtre, paginat, cu `search` pe animal, proprietar, motiv; `de`/`pana` opționale. Sort: `dataOra` (implicit `desc`). |
| GET | `/programari/:id` | A R M | `ProgramareDto` (medicul: doar ale lui, altfel 403) |
| GET | `/programari/intervale-libere` | A R | `?medicId&data=YYYY-MM-DD&durataMin=30` → `{ start: string, sfarsit: string }[]` (pas 15 min, doar viitoare, doar în program) |
| POST | `/programari` | A R | Creare: `{ animalId, medicId, dataOra, durataMin, motiv }` → 201 |
| PATCH | `/programari/:id` | A R | `{ medicId?, dataOra?, durataMin?, motiv? }` (BR-16; revalidează BR-10–BR-14 excluzând programarea însăși) |
| POST | `/programari/:id/anuleaza` | A R | → `ProgramareDto` (BR-15) |
| POST | `/programari/:id/neprezentat` | A R | → `ProgramareDto` (doar după `dataOra`) |

Validare la creare/modificare, în ordine: câmpuri (`motiv` 3–255, `dataOra` ISO), BR-14, BR-11, BR-10, BR-12, BR-13. Verificarea BR-13 în serviciu:

```sql
SELECT 1 FROM programari
WHERE medic_id = $1 AND status IN ('programata', 'efectuata') AND id <> $4
  AND tstzrange(data_ora, data_ora_sfarsit, '[)') && tstzrange($2, $3, '[)')
LIMIT 1
```

(`$4 = 0` la creare). Excepția `23P01` din DB, prinsă de filtru, acoperă cererile concurente.

`creatDe` = utilizatorul autentificat.

## 12. Consultații — `consultatii` (M7)

```ts
export interface ServiciuPrestatDto {
  id: number; serviciuId: number; denumire: string; categorie: CategorieServiciu;
  cantitate: number; pretAplicat: number; valoare: number;
}
export interface PrescriptieDto {
  id: number; medicamentId: number; denumire: string; unitateMasura: string; cantitate: number;
  doza: string; durataZile: number | null; instructiuni: string | null; eliberat: boolean;
  pretAplicat: number; valoare: number; // valoare = 0 dacă nu e eliberat
}
export interface ConsultatieListItemDto {
  id: number; dataOra: string; programareId: number | null; animal: AnimalRef; proprietar: ProprietarRef;
  medic: MedicRef; diagnostic: string | null; inchisa: boolean; facturaActiva: FacturaRef | null;
}
export interface ConsultatieDto {
  id: number; programareId: number | null; dataOra: string;
  greutateKg: number | null; temperatura: number | null; anamneza: string | null;
  diagnostic: string | null; recomandari: string | null; inchisa: boolean; dataInchiderii: string | null;
  animal: AnimalDto; medic: MedicRef;
  servicii: ServiciuPrestatDto[]; prescriptii: PrescriptieDto[]; vaccinari: VaccinareDto[];
  totaluri: { servicii: number; medicamente: number; total: number };
  facturaActiva: FacturaRef | null;
  poateModifica: boolean; // !inchisa && (admin || medicul consultației)
}
```

| Metodă | Rută | Roluri | Descriere |
|---|---|---|---|
| GET | `/consultatii` | A R M | Paginat. `search` pe animal, proprietar, diagnostic. Filtre: `animalId`, `medicId`, `de`, `pana`, `inchisa`, `facturata` (`true`/`false`). Sort: `dataOra` (implicit `desc`). |
| GET | `/consultatii/:id` | A R M | `ConsultatieDto` |
| POST | `/consultatii` | A M | `{ programareId }` (BR-20) sau `{ animalId, medicId? }` (BR-21) → 201 + `ConsultatieDto` |
| PATCH | `/consultatii/:id` | A M | `{ greutateKg?, temperatura?, anamneza?, diagnostic?, recomandari? }` (BR-23, BR-24, BR-35; texte ≤ 5000) |
| POST | `/consultatii/:id/inchide` | A M | BR-25 → `ConsultatieDto` |
| POST | `/consultatii/:id/redeschide` | A M | BR-26 → `ConsultatieDto` |
| POST | `/consultatii/:id/servicii` | A M | `{ serviciuId, cantitate }` (cantitate 1–99, implicit 1; BR-27, BR-28) → `ConsultatieDto` |
| PATCH | `/consultatii/:id/servicii/:linieId` | A M | `{ cantitate }` → `ConsultatieDto` |
| DELETE | `/consultatii/:id/servicii/:linieId` | A M | → `ConsultatieDto` |
| POST | `/consultatii/:id/prescriptii` | A M | `{ medicamentId, cantitate, doza, durataZile?, instructiuni?, eliberat }` (`cantitate` > 0, 2 zecimale, ≤ 1000; `doza` 2–100; `durataZile` 1–365; `instructiuni` ≤ 1000; BR-27, BR-29, BR-30) → `ConsultatieDto` |
| PATCH | `/consultatii/:id/prescriptii/:linieId` | A M | `{ doza?, durataZile?, instructiuni? }` → `ConsultatieDto` |
| DELETE | `/consultatii/:id/prescriptii/:linieId` | A M | Readaugă stocul dacă `eliberat` → `ConsultatieDto` |
| POST | `/consultatii/:id/vaccinari` | A M | `{ medicamentId, dataRapel?, serieLot?, observatii? }` (BR-31, BR-32) → `ConsultatieDto` |
| DELETE | `/consultatii/:id/vaccinari/:vaccinareId` | A M | Readaugă 1 în stoc → `ConsultatieDto` |

Toate operațiile de scriere pe linii verifică întâi BR-23 și BR-24 și rulează într-o tranzacție. Toate întorc consultația completă, reîncărcată, ca frontend-ul să înlocuiască starea dintr-o bucată.

Recepția are doar citire; nu poate crea consultații.

## 13. Vaccinări — `vaccinari` (M8)

```ts
export interface VaccinareDto {
  id: number; animalId: number; animal: AnimalRef; proprietar: ProprietarRef;
  medicamentId: number; vaccin: string; consultatieId: number | null; externa: boolean;
  dataAdministrarii: string; dataRapel: string | null; serieLot: string | null; observatii: string | null;
}
```

| Metodă | Rută | Roluri | Descriere |
|---|---|---|---|
| GET | `/vaccinari` | A R M | Paginat. `search` pe animal, proprietar, vaccin, serie lot. Filtre: `animalId`, `medicamentId`, `externa`, `de`, `pana` (pe `dataAdministrarii`). Sort: `dataAdministrarii` (implicit `desc`), `dataRapel`. |
| POST | `/vaccinari` | A R M | Vaccinare externă: `{ animalId, medicamentId, dataAdministrarii, dataRapel?, serieLot?, observatii? }` (BR-32, BR-33; `serieLot` ≤ 50, `observatii` ≤ 255, de exemplu numele clinicii) |
| PATCH | `/vaccinari/:id` | A R M | `{ dataRapel?, serieLot?, observatii? }`; pentru vaccinările din consultații se aplică BR-23 și BR-24 (doar medicul consultației sau admin, doar cât timp e deschisă) |
| DELETE | `/vaccinari/:id` | A R M | Doar vaccinări externe (BR-33) |

## 14. Facturi — `facturi` (M9)

```ts
export interface FacturaListItemDto {
  id: number; numar: string; dataEmiterii: string; total: number; status: StatusFactura;
  metodaPlata: MetodaPlata | null; dataPlatii: string | null; consultatieId: number;
  animal: AnimalRef; proprietar: ProprietarRef; medic: MedicRef;
}
export interface LinieFacturaDto {
  tip: 'serviciu' | 'medicament'; denumire: string; cantitate: number; unitate: string; // 'buc' pentru servicii
  pretUnitar: number; valoare: number;
}
export interface FacturaDto extends FacturaListItemDto {
  motivAnulare: string | null; linii: LinieFacturaDto[];
  consultatie: { id: number; dataOra: string; diagnostic: string | null };
}
```

| Metodă | Rută | Roluri | Descriere |
|---|---|---|---|
| GET | `/facturi` | A R M | Paginat. `search` pe număr, proprietar, animal. Filtre: `status` (repetabil), `metodaPlata`, `proprietarId`, `de`, `pana` (pe `dataEmiterii`, zi RO). Sort: `dataEmiterii` (implicit `desc`), `numar`, `total`. Răspunsul are în plus `sumar: { totalEmise: number; totalPlatite: number }` pe filtrele curente. |
| GET | `/facturi/de-emis` | A R | Consultații închise fără factură activă: `ConsultatieListItemDto[]`, sortate după `dataOra` desc (max 100) |
| GET | `/facturi/:id` | A R M | `FacturaDto`; liniile se citesc din `servicii_prestate` și `prescriptii` (doar `eliberat`) |
| GET | `/facturi/:id/pdf` | A R M | `application/pdf`, `Content-Disposition: attachment; filename="Factura-VC-2026-000123.pdf"` (`docs/RAPOARTE.md` §8) |
| POST | `/facturi` | A R | `{ consultatieId }` (BR-40, BR-41, BR-42) → 201 + `FacturaDto` |
| POST | `/facturi/:id/plateste` | A R | `{ metodaPlata }` (BR-43) → `FacturaDto` |
| POST | `/facturi/:id/anuleaza` | A | `{ motiv }` (BR-43) → `FacturaDto` |

Emiterea rulează într-o tranzacție care blochează consultația (`SELECT … FROM consultatii WHERE id = $1 FOR UPDATE`), verifică BR-40, calculează totalul, obține numărul și inserează factura.

## 15. Rapoarte și tablou de bord — `rapoarte`

Specificate complet în `docs/RAPOARTE.md`. Rezumat:

| Metodă | Rută | Roluri |
|---|---|---|
| GET | `/rapoarte/fisa-pacient/:animalId` | A R M |
| GET | `/rapoarte/fisa-pacient/:animalId/pdf` | A R M |
| GET | `/rapoarte/rapeluri` | A R M |
| GET | `/rapoarte/incasari` | A |
| GET | `/rapoarte/ocupare` | A |
| GET | `/rapoarte/stoc` | A R M |
| GET | `/rapoarte/specii` | A M |
| GET | `/rapoarte/tablou-de-bord` | A R M |

## 16. Coduri de răspuns

| Situație | Cod |
|---|---|
| Citire / modificare / acțiune reușită | 200 |
| Creare | 201 |
| Ștergere, resetare/schimbare parolă | 204 |
| Validare eșuată, regulă de business pe datele trimise | 400 |
| Neautentificat, token invalid sau expirat | 401 |
| Rol nepermis, resursă a altui medic, cont dezactivat | 403 |
| Resursă inexistentă | 404 „{Resursa} nu a fost găsită.” (de exemplu „Animalul nu a fost găsit.”) |
| Conflict cu starea existentă (suprapunere, stoc, status, unicitate, referințe) | 409 |
