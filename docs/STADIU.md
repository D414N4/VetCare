# VetCare — raport de stadiu pentru coordonare

Data raportului: **2026-12-08, 09:55 (Europe/Bucharest)**. Destinatar: agentul
care coordonează dezvoltarea. Documentul e autonom; detaliile complete, pe
faze, sunt în [`PROGRES.md`](./PROGRES.md) (jurnal cronologic, ~740 de rânduri)
și în [`DECIZII.md`](./DECIZII.md) (68 de decizii în afara brief-ului).

## 1. Rezumat

- **Toate fazele F0–F9 din `BRIEF.md` §9.1 sunt gata** și au criteriile
  „Gata când” verificate efectiv pe 2026-12-07 / 2026-12-08, după migrarea la
  Node 24 / pnpm 12.
- Release: tag-ul **`v1.0`** (= `faza-F9`, commit `942ba07`). Milestone-ul
  Nota 1 e tag-ul `nota-1` (= `faza-F7`).
- Toate cele **45 de reguli BR-xx** din brief sunt implementate și au teste care
  le numesc (`it('BR-13: …')`).
- Suitele de teste: **922 unitare** (API 624, web 296, shared 2), **17 e2e
  API**, **161 UI Playwright** — toate trec.
- Scenariul de demo §9.3 (pașii 1–9) e automatizat prin interfață și trece în
  **ambele variante**: „azi, prin interfață” (în programul clinicii, verificată
  pe 2026-12-08) și „scurtcircuit” (în afara programului, 2026-12-07); în dev și
  în Docker.
- Distribuția Docker (`docker compose up --build` → http://localhost:8080) e
  verificată pe o copie curată a repo-ului, inclusiv cu `--no-cache`.
- Probleme deschise: **una, minoră și în afara cerințelor** (§9).

## 2. Repo, istoric, tag-uri

| Tag                  | Commit    | Data       | Conținut                                                             |
| -------------------- | --------- | ---------- | -------------------------------------------------------------------- |
| `faza-F0`            | `6d0546e` | 2026-11-10 | monorepo pnpm + Turborepo, NestJS, React + Vite, shared, Docker `db` |
| `faza-F1`            | `b3e70ae` | 2026-11-10 | migrări din `schema.sql`, entități, seed                             |
| `faza-F2`            | `a045e2d` | 2026-11-10 | autentificare JWT, roluri, utilizatori, layout                       |
| `faza-F3`            | `a0c5511` | 2026-11-10 | nomenclatoare M3, M4, M5, M10                                        |
| `faza-F4`            | `81bdbb3` | 2026-11-10 | proprietari și animale M1, M2                                        |
| `faza-F5`            | `2926994` | 2026-11-10 | programări M6 (calendar)                                             |
| `faza-F6`            | `721caf5` | 2026-11-11 | consultații M7, vaccinări M8, stoc                                   |
| `faza-F7` / `nota-1` | `a8d65fc` | 2026-11-11 | facturi M9, PDF, tablou de bord                                      |
| `faza-F8`            | `eeb1474` | 2026-11-11 | rapoarte R1–R6, CSV, PDF fișă                                        |
| `faza-F9` / `v1.0`   | `942ba07` | 2026-12-07 | Docker, Playwright, revizie UI, capturi, README                      |

- Commit-urile urmează formatul `<tip>(F<n>): <descriere>` + `Faza: F<n>`.
  Corecturile la fazele anterioare făcute în F9 sunt commit-uri F9 care
  menționează faza atinsă în corp.
- **`faza-F8` e anterior migrării la Node 24 / pnpm 12.** Tag-ul nu a fost
  mutat; verificările valabile sunt cele refăcute după migrare (§5).
- După `v1.0` există doar commit-uri de documentație (rularea scenariului în
  program și acest raport). Tag-urile nu au fost mutate.
- Nu s-a făcut niciun `push`; repo-ul e doar local.

## 3. Stack efectiv

| Componentă | Versiune                                                                                                          | Față de brief §2                                                                                               |
| ---------- | ----------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------- |
| Node.js    | 24.22.2 (`.nvmrc` 24, `engines >=24 <25`)                                                                         | **abatere cerută de utilizator**: brief-ul cerea Node 22; `BRIEF.md` §2/§3 a fost actualizat la cerere         |
| pnpm       | 12.18.0 (`packageManager`)                                                                                        | **abatere cerută de utilizator** (brief: pnpm 10); setările pnpm sunt acum în `pnpm-workspace.yaml`            |
| TypeScript | ~5.9.3                                                                                                            | conform                                                                                                        |
| Turborepo  | 2.x (2.11.10 în lockfile)                                                                                         | conform                                                                                                        |
| API        | NestJS 11, TypeORM ~0.3.28, PostgreSQL 16, Jest 30                                                                | conform                                                                                                        |
| Web        | React 19, Vite 7, Mantine 8, React Router 7, TanStack Query 5, FullCalendar 6.1, Recharts 3, dayjs 1.11, Vitest 3 | conform                                                                                                        |
| Teste UI   | `@playwright/test` 1.65, `pg` 8, `pdfjs-dist` 6.5 — doar în `apps/e2e-ui` (devDependencies)                       | **pachet nou**, cerut explicit pentru F9 (DECIZII „Testele de acceptanță prin browser”, „Capturile de ecran…”) |
| Docker     | `node:24.22.2-alpine`, `nginx:1.28.0-alpine`, `postgres:16`                                                       | conform §3.6, cu Node/pnpm actualizate                                                                         |

Pachetele interzise de brief (Prisma, Sequelize, Next.js, Redux, MUI,
Tailwind, Moment.js, Passport) nu sunt folosite. `synchronize: true` nu e
folosit; schema vine din 2 migrări (`InitialSchema`, `ReportViews`), identice
cu `docs/schema.sql`.

## 4. Ce s-a implementat

Structură: `apps/api` (module: `auth`, `utilizatori`, `medici`, `specii`,
`servicii`, `medicamente`, `proprietari`, `animale`, `programari`,
`consultatii`, `vaccinari`, `facturi`, `rapoarte`, `pdf`), `apps/web` (feature
folders cu aceleași domenii + `dashboard`, `administrare`, `system`),
`packages/shared` (enumuri, DTO-uri, tipuri comune), `apps/e2e-ui`
(Playwright), `docker/nginx.conf`, `docker-compose.yml`.

| Fază | Livrat                                                                                                                                                                                                                                                                           |
| ---- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| F0   | monorepo, lint / typecheck / test / build prin turbo, `docker compose` cu `name: vetcare` și bind mount `./.docker-data/postgres`, temă luminoasă/întunecată fără flicker                                                                                                        |
| F1   | migrările din `schema.sql` (tabele + view-uri `v_rapeluri`, `v_stoc_medicamente`, `v_linii_venit` etc.), `pg-types.ts` (coloanele `date` ca text) importat primul, seed determinist pe ziua reală (300 de proprietari, ~2.800 de programări, ~2.200 de facturi), `pnpm db:reset` |
| F2   | login JWT, `/auth/me`, schimbarea parolei, gărzi pe roluri (A/R/M), utilizatori M10 cu asocierea cont–medic (BR-60–BR-65), „Acces interzis” în UI, mesajele de eroare din §5.4                                                                                                   |
| F3   | M3 medici, M4 servicii, M5 medicamente (intrări și ajustări de stoc), M10 specii; căutare, filtre, paginare, dezactivare (BR-04)                                                                                                                                                 |
| F4   | M1 proprietari, M2 animale (BR-01–BR-07), dezactivare cu BR-05, ștergere doar fără istoric                                                                                                                                                                                       |
| F5   | M6 calendar FullCalendar în fusul clinicii, intervale libere, BR-10–BR-16 (program L–V 09–17, suprapunere, medic/animal activ, anulare, neprezentare)                                                                                                                            |
| F6   | M7 consultație (din programare sau de urgență), servicii prestate, prescripții cu scăderea și refacerea stocului, vaccinări cu rapel, închidere / redeschidere (BR-20–BR-35), M8 registrul de vaccinări                                                                          |
| F7   | M9 facturi: emitere cu numerotare `VC-AAAA-NNNNNN`, încasare, anulare cu motiv (BR-40–BR-45), PDF; tabloul de bord pe roluri (adus din F9)                                                                                                                                       |
| F8   | rapoartele R1 fișa pacientului (+ PDF), R2 rapeluri, R3 încasări, R4 ocupare, R5 stoc, R6 specii, cu filtre în URL, grafice, export CSV (BR-50–BR-52)                                                                                                                            |
| F9   | Dockerfile-uri multi-stage (`turbo prune`), nginx, serviciile `api` și `web`; Playwright (scenariu, rute, revizie UI, formulare, capturi); tabele fără derulare la 768/1280 px; corecturi UI; 32 de capturi în `docs/capturi/`; README complet                                   |

## 5. Ce s-a verificat (și când)

Toate pe Node 24.22.2 / pnpm 12.18.0, pe mașina locală, cu PostgreSQL 16 în
Docker.

| Verificare                                                                                                  | Când                                                                         | Rezultat                                                                                                                                                              |
| ----------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `pnpm lint --force && pnpm typecheck --force && pnpm test --force && pnpm build --force` (fără cache turbo) | 2026-12-07 20:04                                                             | exit 0; API 624/624, web 296/296, shared 2/2                                                                                                                          |
| `pnpm lint && pnpm typecheck` după ultima corectură de test                                                 | 2026-12-07 20:33                                                             | 5/5 sarcini                                                                                                                                                           |
| `pnpm test:e2e` (API pe bază de test izolată)                                                               | 2026-12-07 20:05                                                             | 17/17                                                                                                                                                                 |
| `pnpm db:reset` + interogările `SEED.md` §9                                                                 | 2026-12-07 20:06                                                             | toate în intervale (300 / 435 / 2.822 / 2.230 / 3.236 / 1.483 / 652 / 2.204; azi 17; rapeluri 74 + 43; stoc 3 / 3 / 17; facturi anulate 6, emise 46; inconsistențe 0) |
| `pnpm test:ui` (scenariu 8 + rute 66 + revizie 87)                                                          | 2026-12-07 20:06 (în afara programului) și **2026-12-08 09:46 (în program)** | 161/161 de ambele dăți                                                                                                                                                |
| Comparația SQL a rapoartelor cu interogările din `RAPOARTE.md`                                              | 2026-12-07 20:24                                                             | 226 de comparații, 0 diferențe                                                                                                                                        |
| Pornirea API-ului din `dist/`                                                                               | 2026-12-07 20:15                                                             | 0 avertismente (inclusiv „Duplicate DTO”)                                                                                                                             |
| F4 și F5 prin cereri reale (curl)                                                                           | 2026-12-07 20:23                                                             | BR-05 → 409 cu mesajul exact; ora din afara programului → 400 cu mesajul exact                                                                                        |
| Docker pe copie curată (`git clone` în `.tmp/`, proiect `vetcare-clean`)                                    | 2026-12-07 20:15–20:33 și 2026-12-08 09:45                                   | detalii în §7                                                                                                                                                         |

## 6. Scenariul de demo `BRIEF.md` §9.3

Automatizat în `apps/e2e-ui/tests/scenario.spec.ts`, 8 teste pentru pașii
1–9 (pașii 4 și 7 sunt în același test). Variantele (DECIZII „Scenariul §9.3
în afara programului clinicii”):

- **în program** (L–V, 09:00–17:00 ora României): pasul 3 creează programarea
  prin interfață, la primul interval liber de azi, iar refuzul suprapunerii se
  verifică azi;
- **în afara programului**: testul inserează în bază, înaintea pasului 4, o
  programare `programata` pentru azi la o oră trecută; refuzul suprapunerii se
  verifică prin UI pe următoarea zi lucrătoare. Regulile de business și ora
  serverului nu sunt modificate.

| Rulare                                 | Ora                        | Variantă                | Rezultat      |
| -------------------------------------- | -------------------------- | ----------------------- | ------------- |
| dev :5173 (3 rulări)                   | 2026-12-07, 20:05–20:33    | scurtcircuit            | 8/8           |
| Docker :8081 și :8080                  | 2026-12-07, 20:20 și 20:29 | scurtcircuit            | 8/8           |
| dev :5173                              | **2026-12-08, 09:44**      | **azi, prin interfață** | 8/8           |
| Docker :8080, copie curată a `942ba07` | **2026-12-08, 09:45**      | **azi, prin interfață** | 8/8           |
| dev :5173, în `pnpm test:ui` complet   | **2026-12-08, 09:46**      | **azi, prin interfață** | 8/8 (161/161) |

Varianta „azi” e confirmată și în bază: programarea scenariului are `creat_la`
egal cu momentul rulării și `data_ora` egal cu primul interval liber de după
ora curentă (09:45 și 10:00).

| Pas   | Ce verifică testul                                                                                                                                    |
| ----- | ----------------------------------------------------------------------------------------------------------------------------------------------------- |
| 1     | recepția vede programările de azi și rapelurile scadente                                                                                              |
| 2     | adaugă proprietarul Marin Ioana și pisica Tigrișor                                                                                                    |
| 3     | programare cu Dr. Ana Popescu; suprapunerea refuzată cu „Medicul are deja o programare în intervalul ales.”                                           |
| 4 + 7 | medicul completează consultația (servicii, prescripție Meloxicam, vaccinare Purevax cu rapel), prescripția peste stoc e refuzată, închide consultația |
| 5     | recepția emite factura, încasează cu cardul, descarcă PDF-ul (`%PDF-`)                                                                                |
| 6     | stocul vaccinului și al Meloxicamului a scăzut                                                                                                        |
| 8     | adminul vede R3 cu încasarea nouă, R2, R5, R4, R6 și exportă fișa lui Tigrișor în PDF                                                                 |
| 9     | adminul anulează factura cu motiv; medicul redeschide consultația                                                                                     |

## 7. Distribuția Docker

`docker compose up --build -d` pornește `db` → `api` (migrări, apoi seed
doar dacă `utilizatori` e goală, cu `SEED_ON_START=true`; healthcheck
`/api/health`) → `web` (nginx pe 8080, `try_files`, proxy `/api/`).

Verificat pe copie curată a repo-ului, cu un proiect Compose și un director
de date separate (baza de dezvoltare neatinsă):

- containerele devin `healthy` în ~30–50 s; aplicația la http://localhost:8080,
  adrese adânci (`/facturi`) → 200;
- login pe cele 3 roluri, liste și rapoarte cu datele de seed, medicul pe R3 →
  403, PDF-ul facturii și al fișei prin nginx (`application/pdf`,
  `Content-Disposition: attachment`);
- Playwright pe Docker: rute 66/66, scenariul 8/8 (ambele variante);
- repornirea `api` nu reface seed-ul; reconstruire `--no-cache` reușită;
- curățare completă după fiecare test (containere, volume, imagini, clona).

Conturi demo: `admin@vetcare.ro` / `Admin123!`, `receptie@vetcare.ro` și
`receptie2@vetcare.ro` / `Receptie123!`, `ana.popescu@vetcare.ro` (și ceilalți
medici activi) / `Medic123!`; `elena.dumitrescu@vetcare.ro` e inactiv intenționat.

## 8. Revizia UI (`UI.md` §7)

Pe toate cele 22 de rute autentificate din `UI.md` §3.6, plus `/login`:

| Criteriu                                                                                                              | Cum s-a verificat                                            |
| --------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------ |
| încărcare fără erori de consolă și fără 5xx, „Acces interzis” pe rutele interzise                                     | automat, 22 de rute × 3 roluri × 3 lățimi (`routes.spec.ts`) |
| fără derulare orizontală a paginii la 768 / 1280 px; tabelele derulează doar în container și doar la 375 px           | automat, în același test                                     |
| schelet la încărcare, eroare cu „Reîncearcă”                                                                          | automat, toate paginile cu date (`review.spec.ts`)           |
| stare goală și filtre / căutare păstrate în URL (inclusiv „Înapoi”)                                                   | automat, 13 pagini                                           |
| butoane de scriere doar pentru rolurile permise                                                                       | automat, toate paginile cu butoane de scriere × 3 roluri     |
| validare cu erori pe câmpuri, eroarea 400 a API-ului pe câmp, 409 real, notificări, `loading`, confirmări distructive | automat, 10 formulare (`forms.spec.ts`) + scenariu           |
| tema luminoasă / întunecată                                                                                           | capturi revăzute vizual (toate paginile, ambele teme)        |

Tabelul complet pagină × criteriu e în `PROGRES.md`, secțiunea F9. Trei
celule nu sunt automatizate (confirmarea anulării programării, starea goală
R5, recepția readonly pe consultație); au fost verificate în fazele lor.

Capturi: 32 de imagini în `docs/capturi/` (1440×900, `deviceScaleFactor: 2`),
cu descrieri în `docs/capturi/README.md`; se regenerează cu
`pnpm --filter e2e-ui capturi`, după scenariu.

## 9. Probleme cunoscute și limitări

1. **La 1200 px** (lățime necerută de brief), tabelele din `/facturi` și R4
   derulează în containerul lor cu 35 / 80 px; pagina nu derulează. Nu s-a
   modificat aspectul pentru o lățime din afara criteriilor (768 și 1280 px
   sunt fără derulare).
2. Testele UI presupun browserul în fusul `Europe/Bucharest` (convenție
   documentată în README); aritmetica pe zile e independentă de fus
   (DECIZII F8), dar afișarea orelor folosește fusul clinicii.
3. `JWT_SECRET` are în Compose o valoare demonstrativă implicită (DECIZII
   „Variabile pentru Compose”); trebuie înlocuită la orice instalare reală.

## 10. Abateri și decizii cu impact pentru coordonare

Toate cele 68 sunt în `DECIZII.md`; cele care schimbă comportamentul sau
completează brief-ul:

- **Node 24 / pnpm 12** în loc de Node 22 / pnpm 10, la cererea
  utilizatorului; brief-ul actualizat.
- **Tabloul de bord** implementat în F7 (nu în F9), după contractul din
  `RAPOARTE.md` §7.
- **Mesaje nespecificate în brief** fixate în F2/F3/F4/F8 (de exemplu „Nu
  aveți acces la această resursă.”, „Sesiunea a expirat…”, conflictele
  concurente cu „…s-a schimbat între timp. Reîncărcați datele…”, validările
  filtrelor rapoartelor, 400 „Identificator invalid.” pentru ID-uri din rută
  în afara `integer`).
- **Concurență**: mutațiile pe mai multe tabele blochează rândurile într-o
  ordine fixă și reverifică după blocare (F3, F4, F6, F7); rapoartele R3, R4,
  R6 citesc într-un snapshot `REPEATABLE READ`.
- **Facturi**: numărul se alocă după validare (cererile refuzate nu consumă
  numere); o factură anulată a cărei consultație a fost modificată ulterior
  își afișează liniile ca indisponibile, fără schimbare de schemă (F7).
- **Seed**: datele sunt generate relativ la ziua reală, cu instantaneul zilei
  la 12:00; API-ul folosește mereu timpul real.
- **Scenariul §9.3** are o ramură de scurtcircuit în afara programului, doar
  în test (§6).
- **Formularele** au validarea nativă a browserului dezactivată
  (`noValidate`), ca mesajele să vină uniform din `@mantine/form` și din API.
- **Docker**: `.dockerignore` specific Dockerfile-ului
  (`apps/<app>/Dockerfile.dockerignore`); imaginea API construită cu
  `pnpm deploy --prod` (doar dependențe de producție + `dist/`).
- `docs/schema.sql` nu a fost modificat după F1 (nicio migrare nouă).

## 11. Cum se lucrează mai departe pe proiect

- Ordinea de citire: `.github/copilot-instructions.md`, `docs/BRIEF.md`,
  `docs/schema.sql`, apoi `API.md` / `UI.md` / `RAPOARTE.md` / `SEED.md`;
  `PROGRES.md` și `DECIZII.md` pentru istoric.
- Porțile obligatorii: `pnpm lint && pnpm typecheck && pnpm test && pnpm build`,
  plus `pnpm test:e2e`; pentru UI, `pnpm db:reset` urmat de `pnpm test:ui`
  (cu `pnpm dev` pornit sau stiva Docker; `UI_BASE_URL` / `UI_DATABASE_URL`
  pentru alte porturi). Proiectul Playwright `rute` depinde de `scenariu`.
- Rezultatul scenariului depinde de ora rulării (vezi §6); ambele ramuri sunt
  valide și raportează varianta în anotarea testului.
- Toolchain-ul (Node, pnpm) e local în `.tmp/toolchain` pe mașina de lucru;
  pe altă mașină e suficient Node 24 + Corepack (`packageManager`), ori doar
  Docker.
- Schimbările de bază de date: migrare TypeORM nouă **și** actualizarea
  `docs/schema.sql`; niciodată `synchronize`.

## 12. Incidente de proces

- 2026-12-07, în testul Docker: trei fișiere temporare cu token-uri JWT ale
  conturilor demo din stiva de test au fost scrise din greșeală în directorul
  părinte al proiectului (`../.tmp-tok-*`), încălcând regula „doar în folderul
  proiectului”. Au fost șterse imediat; token-urile aparțineau unei stive
  efemere, distruse ulterior. Din acel moment, token-urile au fost ținute doar
  în variabile de shell.
- 2026-12-07: o comandă de test s-a blocat (raportat de utilizator); de atunci
  toate rulările Playwright au `timeout` și `--global-timeout`, iar așteptările
  instabile au fost înlocuite cu bucle `toPass`.
