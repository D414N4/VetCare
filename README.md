# VetCare

Aplicație web pentru gestiunea unei clinici veterinare: proprietari și pacienți,
programări, consultații, vaccinări, stoc de medicamente, facturare și rapoarte.
Specificația este în [docs/BRIEF.md](docs/BRIEF.md). Starea implementării și
verificările sunt în [docs/PROGRES.md](docs/PROGRES.md), iar abaterile de la brief
în [docs/DECIZII.md](docs/DECIZII.md). Capturile de ecran sunt în
[docs/capturi/](docs/capturi/README.md).

## Cerințe preliminare

- Node.js 24 (proiectul este verificat cu 24.22.2) și pnpm 12 (12.18.0, fixat în
  `packageManager`).
- Docker cu Compose v2: PostgreSQL 16 în dezvoltare și întreaga aplicație în
  distribuția Docker.
- Porturile libere: 5432, 3000 și 5173 pentru dezvoltare; 8080 pentru Docker.

### Toolchain exclusiv local (opțional)

Dacă Node 24 și pnpm 12 nu sunt instalate, le puteți instala doar în proiect:

```bash
npm install --prefix .tmp/toolchain --cache .tmp/npm-cache --no-audit --no-fund node@24 pnpm@12.18.0
export PATH="$PWD/.tmp/toolchain/node_modules/.bin:$PATH"
export pnpm_config_state_dir="$PWD/.tmp/pnpm-state"
node --version && pnpm --version
```

Dacă npm blochează scripturile de instalare ale pachetelor `node` și `pnpm`,
aprobați doar aceste pachete:
`npm install-scripts approve node pnpm --prefix .tmp/toolchain --cache .tmp/npm-cache`.

Setările pnpm ale proiectului (store, cache, build-urile permise) sunt în
`pnpm-workspace.yaml`. pnpm 12 citește directorul de stare doar din configurația
globală sau din mediu, de aceea `pnpm_config_state_dir` îl ține în proiect.
pnpm refuză pachetele publicate cu mai puțin de o zi în urmă (`minimumReleaseAge`).

## Pornire în dezvoltare

```bash
cp apps/api/.env.example apps/api/.env
pnpm install
pnpm db:up        # PostgreSQL 16 în proiectul Compose „vetcare”
pnpm db:reset     # schemă nouă + migrări + date demo
pnpm dev          # API (watch) și web (Vite) în paralel
```

- Web: http://localhost:5173 (Vite trimite `/api` către API)
- API: http://localhost:3000/api/health
- Swagger: http://localhost:3000/api/docs

Datele PostgreSQL stau în `.docker-data/postgres`, necomis. La prima pornire se
creează și baza `vetcare_test` pentru testele e2e. Nu comiteți `.env`.

### Baza de date

```bash
pnpm db:migrate   # aplică migrările noi (fără synchronize)
pnpm db:seed      # acceptă doar o bază migrată și goală
pnpm db:reset     # șterge schema public, migrează și generează datele demo
```

`db:reset` este distructiv pentru baza din `DATABASE_URL` și este refuzat cu
`NODE_ENV=production`. Datele demo sunt sintetice și relative la ziua curentă din
România; detaliile sunt în [docs/SEED.md](docs/SEED.md). Schema este în
[docs/schema.sql](docs/schema.sql) și se schimbă doar prin migrări TypeORM noi.

## Pornire completă cu Docker

```bash
cp .env.example .env    # opțional: secretul JWT, porturile, datele clinicii
docker compose up --build -d
docker compose ps       # db, api și web ajung „healthy”
```

Aplicația este la http://localhost:8080. Serviciile:

| Serviciu | Ce face                                                                                                                                                   |
| -------- | --------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `db`     | PostgreSQL 16, cu datele în `DB_DATA_DIR` (implicit `./.docker-data/postgres`), pe portul `DB_PORT` (5432), doar pe 127.0.0.1.                            |
| `api`    | Imaginea NestJS (`apps/api/Dockerfile`). La pornire rulează migrările, apoi `main.js`; cu `SEED_ON_START=true` face seed doar dacă `utilizatori` e goală. |
| `web`    | nginx (`docker/nginx.conf`) cu build-ul React; `try_files` pentru rutele SPA și proxy `/api/` → `api:3000`, cu limite potrivite pentru PDF-uri.           |

Imaginile sunt multi-stage (`turbo prune --docker`, `pnpm install
--frozen-lockfile`, `turbo run build`), pe Node 24.22.2 și pnpm 12.18.0. Imaginea
API-ului păstrează doar `dist/`, dependențele de producție și `package.json`.

Stiva Docker folosește același proiect Compose și aceeași bază ca dezvoltarea.
Dacă `pnpm dev` rulează, opriți-l sau alegeți alt port (`API_PORT=3001 docker
compose up -d`). Pentru o instalare separată folosiți alt nume de proiect și alt
director de date, de exemplu `DB_DATA_DIR=./.docker-data/alt DB_PORT=5433
API_PORT=3001 WEB_PORT=8081 docker compose -p vetcare-alt up --build -d`.
Oprire: `docker compose down`. `docker compose down -v` șterge și volumele, dar
datele din bind mount rămân în `DB_DATA_DIR`.

Valorile implicite din `docker-compose.yml` sunt pentru un demo local. Pentru
orice altă instalare schimbați `JWT_SECRET` (minimum 16 caractere) în `.env`.

## Conturi demo

| Rol           | Email                    | Parolă         |
| ------------- | ------------------------ | -------------- |
| Administrator | `admin@vetcare.ro`       | `Admin123!`    |
| Recepție      | `receptie@vetcare.ro`    | `Receptie123!` |
| Medic         | `ana.popescu@vetcare.ro` | `Medic123!`    |

Ceilalți trei medici activi (`mihai.ionescu@`, `ioana.stan@`, `andrei.radu@`
`vetcare.ro`) au aceeași parolă de medic. Contul `elena.dumitrescu@vetcare.ro`
este dezactivat intenționat. Al doilea cont de recepție, `receptie2@vetcare.ro`, are
parola `Receptie123!`.

Ce vede fiecare rol:

- **Administratorul** vede tot, inclusiv rapoartele R3 și R4 și administrarea
  utilizatorilor și a speciilor.
- **Recepția** gestionează evidența, programările și facturile și vede R1, R2 și R5.
- **Medicul** vede doar programările proprii, modifică doar consultațiile proprii
  și vede R1, R2, R5 și R6.

Tabelul complet al rutelor este în [docs/UI.md](docs/UI.md) §3.6.

## Comenzi utile

| Comandă                                              | Ce face                                                |
| ---------------------------------------------------- | ------------------------------------------------------ |
| `pnpm dev`                                           | API și web în modul de dezvoltare                      |
| `pnpm build`                                         | build pentru `shared`, `api` și `web`                  |
| `pnpm lint` / `pnpm typecheck` / `pnpm format`       | ESLint, TypeScript, Prettier                           |
| `pnpm db:up` / `db:migrate` / `db:seed` / `db:reset` | baza de date (vezi mai sus)                            |
| `pnpm --filter api db:revert`                        | anulează ultima migrare                                |
| `pnpm test`                                          | testele unitare (Jest în API, Vitest în web și shared) |
| `pnpm test:e2e`                                      | testele e2e ale API-ului, pe baza `vetcare_test`       |
| `pnpm --filter e2e-ui browsers`                      | instalează Chromium pentru Playwright, în proiect      |
| `pnpm test:ui`                                       | testele de acceptanță prin browser (Playwright)        |
| `pnpm --filter e2e-ui capturi`                       | regenerează capturile din `docs/capturi/`              |

## Teste

```bash
pnpm lint && pnpm typecheck && pnpm test && pnpm build
pnpm test:e2e
```

- **Unitare**: fiecare regulă de business are teste care o numesc în descriere
  (`BR-13: …`).
- **e2e API** (`apps/api/test`): folosesc `DATABASE_URL_TEST`, resetează doar
  baza `vetcare_test` și generează un seed minim. Refuză baza principală și
  `NODE_ENV=production`.
- **UI** (`apps/e2e-ui`, Playwright, Chromium): rulează pe aplicația pornită
  fie în dezvoltare, fie în Docker:

  ```bash
  pnpm --filter e2e-ui browsers                       # o singură dată
  pnpm db:reset                                       # scenariul cere date proaspete
  UI_BASE_URL=http://localhost:5173 pnpm test:ui      # sau http://localhost:8080 (implicit)
  ```

  Proiectele Playwright:
  - `scenariu`: scenariul de demo din BRIEF §9.3, pașii 1–9, prin interfață.
  - `rute`: testul de fum pe toate rutele, pentru fiecare rol.
  - `revizie`: verificările din UI.md §7: schelet, stare goală, eroare cu
    „Reîncearcă”, butoane pe roluri, validare, confirmări.

  Scenariul inserează direct în bază (`UI_DATABASE_URL`, implicit baza de
  dezvoltare de pe 5432) o programare de azi doar dacă rulează în afara
  programului clinicii; mecanismul este descris în `docs/DECIZII.md`. Rapoartele
  Playwright se scriu în `.tmp/e2e-ui/`.

## Structura proiectului

```
apps/
  api/        NestJS 11 + TypeORM 0.3: module pe domenii, migrări, seed, teste Jest și e2e
  web/        React 19 + Vite 7 + Mantine 8: features/<domeniu>, componente comune, teste Vitest
  e2e-ui/     teste de acceptanță Playwright (scenariu, rute, revizie, capturi)
packages/
  shared/     tipuri, enumerări, constante și validări comune API–web
docker/       nginx.conf și inițializarea bazei de test
docs/         specificația (BRIEF, API, UI, RAPOARTE, SEED, schema.sql), PROGRES, DECIZII, capturi
```

## Convenții și fusul orar

- **Fusul orar al browserului**: aplicația presupune că browserul utilizatorilor
  clinicii este configurat pe `Europe/Bucharest`. Calendarul FullCalendar
  folosește explicit acest fus, iar regulile de zi și oră din API (programul L–V
  09:00–17:00, „azi”, rapeluri) folosesc tot `Europe/Bucharest`.
- **Date și ore**: API-ul transmite momentele ca ISO UTC și zilele ca
  `YYYY-MM-DD`.
- **Bani**: sumele sunt numere în JSON, afișate ca `1.234,50 lei`; prețurile
  sunt finale.
- **Limba**: domeniul este în română fără diacritice în cod (`Programare`,
  `/api/programari`); textele pentru utilizator sunt în română, cu diacritice.

## Istoric

Fazele F0–F9 sunt livrate succesiv, cu tag-urile `faza-F0` … `faza-F9`.
Milestone-ul Nota 1 (F0–F7) are tag-ul `nota-1`, iar versiunea completă tag-ul
`v1.0`.
