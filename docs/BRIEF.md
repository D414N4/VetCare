# VetCare — Brief de implementare

Sistem web de gestiune pentru o clinică veterinară. Proiect individual pentru disciplina „Managementul proiectelor și serviciilor IT”, 2026–2027.

Acest brief este specificația completă a aplicației. Este scris pentru agenți de cod (GitHub Copilot) și pentru dezvoltator. Un agent trebuie să poată implementa orice fază fără să ceară informații suplimentare.

## 0. Cum se folosește brief-ul

### 0.1 Fișierele specificației

| Fișier | Conține |
|---|---|
| `docs/BRIEF.md` (acest fișier) | Produsul, stack-ul, monorepo-ul, convențiile, rolurile, regulile de business, planul pe faze și criteriile de acceptanță |
| `docs/schema.sql` | **Sursa de adevăr** pentru baza de date: 13 tabele, constrângeri, 6 view-uri. Testat pe PostgreSQL 16. |
| `docs/API.md` | Toate endpoint-urile REST: rute, roluri, câmpuri, validări, răspunsuri, erori |
| `docs/UI.md` | Arhitectura frontend-ului, componentele comune, fiecare pagină (machetele M1–M10) |
| `docs/RAPOARTE.md` | Rapoartele R1–R6 și tabloul de bord: interogările SQL, răspunsurile API, ecranele, exportul PDF și CSV |
| `docs/SEED.md` | Datele demonstrative generate de scriptul de seed |

### 0.2 Ordinea de prioritate

Dacă două surse se contrazic, câștigă prima din listă:

1. `docs/schema.sql`
2. Regulile de business din secțiunea 7 a acestui fișier
3. `docs/API.md`, `docs/RAPOARTE.md`
4. `docs/UI.md`, `docs/SEED.md`
5. Documentul de analiză din etapa 1 (doar context; brief-ul îl rafinează, vezi secțiunea 10)

### 0.3 Reguli pentru agenți

- Lucrează pe **o singură fază** (secțiunea 9) per sarcină / pull request. Nu începe o fază până când dependențele ei nu sunt gata.
- Nu inventa câmpuri, rute, roluri sau reguli care nu sunt în specificație. Dacă ceva lipsește cu adevărat, alege varianta cea mai simplă compatibilă cu brief-ul și notează-o în descrierea PR-ului, la „Decizii luate”.
- Nu modifica structura bazei de date fără o migrare nouă **și** actualizarea lui `docs/schema.sql` în același PR.
- Nu folosi niciodată `synchronize: true` în TypeORM.
- Înainte de a declara o fază gata: `pnpm lint`, `pnpm typecheck`, `pnpm test` și `pnpm build` trec fără erori, iar criteriile de acceptanță ale fazei sunt bifate.
- Textul vizibil utilizatorului este în **limba română, cu diacritice** (ă, â, î, ș, ț — cu virgulă dedesubt, nu cu sedilă).

## 1. Produsul

**VetCare** centralizează activitatea unei clinici veterinare: proprietari și animale, programări pe medici, fișe de consultație, servicii prestate, prescripții, vaccinări cu rapeluri, stocul de medicamente, facturare și rapoarte.

### 1.1 Actori

| Rol (cod) | Cine | Ce face |
|---|---|---|
| `receptie` | Personalul de la recepție | Proprietari, animale, programări, vaccinări externe, facturi și încasări, rapeluri |
| `medic` | Medicii veterinari | Programările proprii, consultații, prescripții, vaccinări, fișa pacientului |
| `admin` | Managerul clinicii | Tot ce pot ceilalți, plus nomenclatoare, utilizatori, anularea facturilor, toate rapoartele |

Proprietarul animalului nu are cont.

### 1.2 Inventarul cerințelor temei

| Cerință | Minim | În aplicație |
|---|---|---|
| Tabele | 6 | 13 (`docs/schema.sql`) |
| Machete de introducere și gestiune | 6 | 10: M1–M10 (`docs/UI.md`) |
| Machete de raportare | 4 | 6: R1–R6, plus tabloul de bord (`docs/RAPOARTE.md`) |

### 1.3 Machete și rapoarte (identificatori folosiți în tot brief-ul)

| Cod | Ecran | Rută frontend |
|---|---|---|
| M1 | Proprietari | `/proprietari`, `/proprietari/:id` |
| M2 | Animale | `/animale` |
| M3 | Medici | `/medici` |
| M4 | Catalog servicii | `/servicii` |
| M5 | Medicamente și stoc | `/medicamente` |
| M6 | Programări (calendar) | `/programari` |
| M7 | Consultație | `/consultatii`, `/consultatii/:id` |
| M8 | Vaccinări | `/vaccinari` |
| M9 | Facturi și încasări | `/facturi`, `/facturi/:id` |
| M10 | Administrare (utilizatori, specii) | `/administrare/utilizatori`, `/administrare/specii` |
| R1 | Fișa pacientului | `/animale/:id` |
| R2 | Rapeluri scadente | `/rapoarte/rapeluri` |
| R3 | Încasări | `/rapoarte/incasari` |
| R4 | Ocuparea medicilor | `/rapoarte/ocupare` |
| R5 | Stoc și consum | `/rapoarte/stoc` |
| R6 | Statistici pe specii | `/rapoarte/specii` |
| D | Tablou de bord | `/` |

## 2. Stack tehnic

Versiunile sunt fixate pe linii majore stabile și bine documentate, ca agenții să genereze cod corect pentru API-urile lor. Nu urca o versiune majoră fără motiv explicit.

| Zonă | Pachet | Versiune |
|---|---|---|
| Runtime | Node.js | 22 LTS (`>=22.13`) |
| Manager de pachete | pnpm (workspaces) | 10.x |
| Monorepo | Turborepo (`turbo`) | 2.x |
| Limbaj | TypeScript | 5.9.x (nu 6 sau 7) |
| Backend | NestJS (`@nestjs/core`, `common`, `platform-express`) | 11.x |
| | `@nestjs/config` | 4.x |
| | `@nestjs/jwt` | 11.x |
| | `@nestjs/swagger` | 11.x |
| | `@nestjs/typeorm` | 11.x |
| ORM | `typeorm` | 0.3.x |
| | `typeorm-naming-strategies` (`SnakeNamingStrategy`) | 4.x |
| Driver | `pg` | 8.x |
| Validare | `class-validator`, `class-transformer` | ultimele stabile |
| Parole | `bcrypt` | 6.x |
| Date calendaristice | `dayjs` (+ pluginurile `utc`, `timezone`, `isoWeek`, `customParseFormat`, locale `ro`) | 1.11.x |
| PDF | `pdfmake` (în API) | 0.2.x |
| Frontend | React + React DOM | 19.x |
| | Vite + `@vitejs/plugin-react` | 7.x / 5.x |
| UI | `@mantine/core`, `hooks`, `form`, `dates`, `notifications`, `modals` | 8.x |
| Icoane | `@tabler/icons-react` | 3.x |
| Rutare | `react-router` | 7.x |
| Date de la server | `@tanstack/react-query` | 5.x |
| HTTP | `axios` | 1.x |
| Calendar | `@fullcalendar/react`, `core`, `daygrid`, `timegrid`, `interaction` | 6.1.x |
| Grafice | `recharts` | 3.x |
| Build pachet comun | `tsup` | 8.x |
| Teste backend | `jest`, `ts-jest`, `supertest` | 30.x |
| Teste frontend | `vitest` | 3.x |
| Seed | `@faker-js/faker` (dependență de producție a API-ului, pentru `SEED_ON_START`) | 10.x |
| Rulare TypeScript (CLI TypeORM, seed în dezvoltare) | `ts-node` | 10.x |
| Lint / format | ESLint 9 (flat config) + `typescript-eslint`, Prettier 3 | |
| Bază de date | PostgreSQL | 16 |
| Containere | Docker Compose | v2 |

Pachete interzise (ca stack-ul să rămână cel ales): Prisma, Sequelize, Next.js, Redux, MUI, Tailwind, Moment.js, Passport.

## 3. Structura monorepo-ului

```
vetcare/
├── apps/
│   ├── api/                      # NestJS (port 3000)
│   └── web/                      # React + Vite (port 5173)
├── packages/
│   └── shared/                   # @vetcare/shared: constante, etichete, tipuri API
├── docs/                         # acest brief
├── docker/
│   └── nginx.conf                # servește web-ul și face proxy /api → api
├── .github/
│   └── copilot-instructions.md
├── docker-compose.yml
├── package.json
├── pnpm-workspace.yaml
├── turbo.json
├── tsconfig.base.json
├── eslint.config.mjs
├── .prettierrc
├── .editorconfig
├── .nvmrc                        # 22
├── .gitignore
└── README.md
```

### 3.1 Fișierele de la rădăcină

`pnpm-workspace.yaml`:

```yaml
packages:
  - "apps/*"
  - "packages/*"
```

`package.json` (rădăcină, `"private": true`, `"packageManager": "pnpm@10.x"` cu versiunea exactă instalată):

| Script | Comandă | Rol |
|---|---|---|
| `dev` | `turbo run dev` | API + web + shared în watch |
| `build` | `turbo run build` | Build complet |
| `lint` | `turbo run lint` | ESLint pe toate pachetele |
| `typecheck` | `turbo run typecheck` | `tsc --noEmit` |
| `test` | `turbo run test` | Teste unitare |
| `test:e2e` | `pnpm --filter api test:e2e` | Teste e2e API (necesită baza de test) |
| `format` | `prettier --write .` | Formatare |
| `db:up` | `docker compose up -d db` | Pornește doar PostgreSQL |
| `db:migrate` | `pnpm --filter api db:migrate` | Rulează migrările |
| `db:seed` | `pnpm --filter api db:seed` | Încarcă datele demo |
| `db:reset` | `pnpm --filter api db:reset` | Șterge schema, migrează, încarcă seed-ul |

`turbo.json`:

```json
{
  "$schema": "https://turbo.build/schema.json",
  "tasks": {
    "build": { "dependsOn": ["^build"], "outputs": ["dist/**"] },
    "dev": { "dependsOn": ["^build"], "cache": false, "persistent": true },
    "lint": { "dependsOn": ["^build"] },
    "typecheck": { "dependsOn": ["^build"] },
    "test": { "dependsOn": ["^build"] }
  }
}
```

`tsconfig.base.json`: `strict: true`, `target: ES2022`, `skipLibCheck: true`, `forceConsistentCasingInFileNames: true`, `noUnusedLocals: true`, `noUnusedParameters: true`, `noFallthroughCasesInSwitch: true`. Fiecare pachet îl extinde.

Prettier: `singleQuote: true`, `trailingComma: "all"`, `printWidth: 100`, `semi: true`.

### 3.2 `packages/shared` (`@vetcare/shared`)

Conține doar cod fără dependențe de runtime (constante, etichete, tipuri), folosit de ambele aplicații.

- Build cu `tsup src/index.ts --format cjs,esm --dts` în `dist/`; `dev` = același cu `--watch`.
- `package.json`: `"main": "dist/index.cjs"`, `"module": "dist/index.js"`, `"types": "dist/index.d.ts"`, câmp `exports` cu `import` / `require` / `types`.
- Fără `enum` TypeScript: constante `as const` + tip derivat.

```ts
export const Rol = { ADMIN: 'admin', RECEPTIE: 'receptie', MEDIC: 'medic' } as const;
export type Rol = (typeof Rol)[keyof typeof Rol];
export const ROL_LABELS: Record<Rol, string> = {
  admin: 'Administrator',
  receptie: 'Recepție',
  medic: 'Medic',
};
```

Conținutul obligatoriu al pachetului:

| Fișier | Exportă |
|---|---|
| `src/enums.ts` | `Rol`, `StatusProgramare` (`programata`, `efectuata`, `anulata`, `neprezentat`), `StatusFactura` (`emisa`, `platita`, `anulata`), `MetodaPlata` (`numerar`, `card`, `transfer`), `CategorieServiciu` (`consultatie`, `vaccinare`, `chirurgie`, `analize`, `imagistica`, `stomatologie`, `ingrijire`, `altele`), `Sex` (`M`, `F`), `StareStoc` (`critic`, `atentie`, `ok`) |
| `src/labels.ts` | Etichetele în română pentru fiecare valoare de mai sus (vezi tabelul de mai jos) |
| `src/clinica.ts` | `FUS_ORAR = 'Europe/Bucharest'`, `PROGRAM_CLINICA = { zile: [1, 2, 3, 4, 5], oraStart: '09:00', oraSfarsit: '17:00', pasMinute: 15, durataMin: 15, durataMax: 240, durataImplicita: 30, minuteLucrateZi: 480 }` |
| `src/api-types.ts` | Interfețele răspunsurilor API (`Paginated<T>`, `ProprietarDto`, …) exact ca în `docs/API.md` |
| `src/validation.ts` | `REGEX_TELEFON`, `REGEX_MICROCIP`, `REGEX_PAROLA` și mesajele lor (secțiunea 5.5) |
| `src/index.ts` | Re-exportă tot |

Etichete:

| Valoare | Etichetă |
|---|---|
| `programata` / `efectuata` / `anulata` / `neprezentat` | Programată / Efectuată / Anulată / Neprezentat |
| `emisa` / `platita` / `anulata` (factură) | Emisă / Plătită / Anulată |
| `numerar` / `card` / `transfer` | Numerar / Card / Transfer bancar |
| `consultatie` / `vaccinare` / `chirurgie` / `analize` / `imagistica` / `stomatologie` / `ingrijire` / `altele` | Consultații / Vaccinări / Chirurgie / Analize de laborator / Imagistică / Stomatologie / Îngrijire / Altele |
| `medicamente` (categorie de venit din rapoarte) | Medicamente |
| `M` / `F` | Mascul / Femelă |
| `critic` / `atentie` / `ok` | Critic / Atenție / Suficient |

### 3.3 `apps/api` (NestJS)

```
apps/api/
├── src/
│   ├── main.ts                   # prefix /api, ValidationPipe, CORS, Swagger, filtre globale
│   ├── app.module.ts
│   ├── config/
│   │   ├── configuration.ts      # citește și validează variabilele de mediu
│   │   └── clinica.config.ts     # nume, adresă, telefon clinică (pentru PDF)
│   ├── database/
│   │   ├── data-source.ts        # DataSource pentru CLI-ul TypeORM
│   │   ├── typeorm.config.ts     # opțiuni comune (folosite de AppModule și de CLI)
│   │   ├── decimal.transformer.ts
│   │   ├── pg-types.ts           # coloanele date rămân text (vezi §4.2)
│   │   ├── run-migrations.ts     # folosit de containerul Docker la pornire
│   │   ├── migrations/
│   │   │   ├── <ts>-InitialSchema.ts   # tabelele din schema.sql
│   │   │   └── <ts>-ReportViews.ts     # view-urile din schema.sql
│   │   └── seed/
│   │       ├── seed.ts           # punct de intrare
│   │       ├── data/             # liste fixe: specii, servicii, medicamente, nume
│   │       └── generators/       # un generator per entitate
│   ├── common/
│   │   ├── decorators/           # @Public(), @Roles(), @CurrentUser()
│   │   ├── guards/               # JwtAuthGuard, RolesGuard (globale)
│   │   ├── filters/              # DatabaseExceptionFilter
│   │   ├── dto/                  # PaginationQueryDto, DateRangeQueryDto
│   │   ├── pagination.ts         # helper paginate()
│   │   ├── numeric.ts            # toNumber() pentru rezultate SQL brute
│   │   └── time.ts               # helperi dayjs în fusul orar al clinicii
│   └── modules/
│       ├── auth/
│       ├── utilizatori/
│       ├── specii/
│       ├── proprietari/
│       ├── animale/
│       ├── medici/
│       ├── servicii/
│       ├── medicamente/
│       ├── programari/
│       ├── consultatii/
│       ├── vaccinari/
│       ├── facturi/
│       ├── rapoarte/
│       └── pdf/                  # PdfService (pdfmake) + șabloane
├── test/                         # e2e (supertest)
├── .env.example
├── Dockerfile
├── nest-cli.json
├── jest.config.ts
└── package.json
```

Fiecare modul de domeniu are: `<nume>.entity.ts`, `dto/` (`create-*.dto.ts`, `update-*.dto.ts`, `query-*.dto.ts`), `<nume>.service.ts`, `<nume>.controller.ts`, `<nume>.module.ts`, `<nume>.service.spec.ts` (unde există reguli de business).

Scripturi `apps/api/package.json`:

| Script | Comandă |
|---|---|
| `dev` | `nest start --watch` |
| `build` | `nest build` |
| `start` | `node dist/main.js` |
| `typecheck` | `tsc --noEmit -p tsconfig.json` |
| `test` | `jest` |
| `test:e2e` | `jest --config test/jest-e2e.config.ts --runInBand` |
| `typeorm` | `typeorm-ts-node-commonjs -d src/database/data-source.ts` |
| `db:migrate` | `pnpm typeorm migration:run` |
| `db:revert` | `pnpm typeorm migration:revert` |
| `db:seed` | `ts-node src/database/seed/seed.ts` |
| `db:reset` | `ts-node src/database/seed/reset.ts && pnpm db:migrate && pnpm db:seed` |

`reset.ts` rulează `DROP SCHEMA public CASCADE; CREATE SCHEMA public;` și refuză să ruleze dacă `NODE_ENV=production`.

`tsconfig.json` al API-ului: `module: commonjs`, `experimentalDecorators: true`, `emitDecoratorMetadata: true`, `strictPropertyInitialization: false` (entități și DTO-uri), `types: ["node", "jest"]`.

### 3.4 `apps/web` (React + Vite)

```
apps/web/
├── src/
│   ├── main.tsx                  # provider-e: Mantine, QueryClient, Auth, Router
│   ├── router.tsx                # createBrowserRouter, rute protejate pe roluri
│   ├── theme.ts
│   ├── api/
│   │   ├── client.ts             # instanță axios, token, interceptor 401
│   │   ├── query-keys.ts
│   │   └── <resursa>.ts          # funcții tipizate per resursă + hook-uri React Query
│   ├── auth/                     # AuthContext, RequireAuth, RequireRole, useAuth
│   ├── components/               # componente comune (docs/UI.md, secțiunea 4)
│   ├── features/
│   │   ├── dashboard/
│   │   ├── proprietari/
│   │   ├── animale/
│   │   ├── medici/
│   │   ├── servicii/
│   │   ├── medicamente/
│   │   ├── programari/
│   │   ├── consultatii/
│   │   ├── vaccinari/
│   │   ├── facturi/
│   │   ├── rapoarte/
│   │   ├── administrare/
│   │   └── auth/                 # LoginPage, ProfilPage
│   └── utils/                    # format.ts, csv.ts, errors.ts, dates.ts
├── index.html
├── vite.config.ts                # proxy /api → http://localhost:3000
├── Dockerfile
└── package.json
```

Scripturi: `dev` (`vite`), `build` (`tsc -b && vite build`), `preview`, `lint`, `typecheck`, `test` (`vitest run`).

### 3.5 Variabile de mediu

`apps/api/.env.example`:

```dotenv
NODE_ENV=development
PORT=3000
DATABASE_URL=postgres://vetcare:vetcare@localhost:5432/vetcare
DATABASE_URL_TEST=postgres://vetcare:vetcare@localhost:5432/vetcare_test
JWT_SECRET=schimba-acest-secret-in-productie
JWT_EXPIRES_IN=8h
CORS_ORIGIN=http://localhost:5173
SEED_ON_START=false
CLINICA_NUME=Clinica Veterinară VetCare
CLINICA_ADRESA=Str. Exemplu nr. 10, Sector 3, București
CLINICA_TELEFON=021 000 0000
CLINICA_EMAIL=contact@vetcare.ro
```

`configuration.ts` validează la pornire: `DATABASE_URL` și `JWT_SECRET` obligatorii (minim 16 caractere în afara lui `development`); dacă lipsesc, aplicația se oprește cu un mesaj clar.

`apps/web/.env.example`: `VITE_API_URL=/api`.

### 3.6 Docker

`docker-compose.yml` are trei servicii:

| Serviciu | Imagine | Porturi | Detalii |
|---|---|---|---|
| `db` | `postgres:16-alpine` | 5432 | `POSTGRES_USER=vetcare`, `POSTGRES_PASSWORD=vetcare`, `POSTGRES_DB=vetcare`; volum `pgdata`; healthcheck `pg_isready`; script de init care creează și `vetcare_test` |
| `api` | build din `apps/api/Dockerfile` | 3000 | `depends_on: db (service_healthy)`; la pornire: `node dist/database/run-migrations.js && node dist/main.js`. `run-migrations.ts` rulează migrările, apoi, dacă `SEED_ON_START=true` și tabela `utilizatori` e goală, apelează funcția exportată de `seed.ts` |
| `web` | build din `apps/web/Dockerfile` | 8080 → 80 | nginx servește `dist/`, `try_files $uri /index.html`, proxy `/api/` → `http://api:3000/api/` |

Dockerfile-urile sunt multi-stage și folosesc `turbo prune <app> --docker`, apoi `pnpm install --frozen-lockfile`, apoi `turbo run build --filter=<app>`. Imaginea finală a API-ului conține doar `dist/`, `node_modules` de producție și `package.json`.

Moduri de rulare:

- **Dezvoltare:** `pnpm install` → `pnpm db:up` → `pnpm db:reset` → `pnpm dev`. Aplicația: http://localhost:5173, Swagger: http://localhost:3000/api/docs.
- **Demo complet:** `docker compose up --build` → http://localhost:8080.

## 4. Baza de date și TypeORM

### 4.1 Sursa de adevăr

`docs/schema.sql` definește tabelele, constrângerile și view-urile. Este testat pe PostgreSQL 16. Migrările nu au voie să se abată de la el.

- Migrarea `InitialSchema`: execută, ca SQL inline în fișierul TypeScript, tot ce este în `schema.sql` până la secțiunea „VIEW-URI PENTRU RAPOARTE”. `down()` șterge obiectele în ordine inversă.
- Migrarea `ReportViews`: execută secțiunea de view-uri. `down()` face `DROP VIEW`.
- Orice schimbare ulterioară = migrare nouă + actualizarea `schema.sql`.
- Tabela de evidență a migrărilor: `migrations_typeorm`.

### 4.2 Configurarea TypeORM

```ts
// typeorm.config.ts — opțiunile comune
{
  type: 'postgres',
  url: process.env.DATABASE_URL,
  entities: [__dirname + '/../modules/**/*.entity.{ts,js}'],
  migrations: [__dirname + '/migrations/*.{ts,js}'],
  migrationsTableName: 'migrations_typeorm',
  namingStrategy: new SnakeNamingStrategy(), // din typeorm-naming-strategies
  synchronize: false,
  logging: ['error', 'warn'],
  extra: { options: '-c timezone=Europe/Bucharest' }, // current_date = ziua din România
}
```

Migrarea inițială setează și la nivel de bază `timezone = 'Europe/Bucharest'`, deci `current_date` și conversiile `::date` din view-uri dau ziua din România indiferent de client.

Valorile `numeric` vin din `pg` ca șiruri de caractere. Toate coloanele `numeric` din entități folosesc transformatorul:

```ts
// decimal.transformer.ts
export const decimalTransformer: ValueTransformer = {
  to: (v?: number | null) => v,
  from: (v?: string | null) => (v === null || v === undefined ? v : Number(v)),
};
```

Interogările SQL brute (rapoarte, `queryRunner.query`) întorc tot șiruri pentru `numeric` și `bigint`. În SQL, numărătorile se convertesc cu `::int`; sumele de bani se convertesc în serviciu cu `toNumber()` din `common/numeric.ts`.

**Obligatoriu — coloanele `date` ca text.** Implicit, driverul `pg` transformă o coloană `date` într-un `Date` JavaScript la miezul nopții în fusul procesului. Pe un server cu fusul României, `2026-11-20` devine `2026-11-19T22:00:00.000Z`, deci o zi în urmă (verificat). Fișierul `src/database/pg-types.ts` rezolvă problema și este importat **primul** în `main.ts`, `data-source.ts`, `seed.ts` și în setup-ul testelor e2e:

```ts
import { types } from 'pg';
types.setTypeParser(types.builtins.DATE, (value: string) => value); // 'YYYY-MM-DD' rămâne text
```

Particularitate verificată: `manager.query('UPDATE … RETURNING …')` pe Postgres întoarce `[rânduri, numărRânduriAfectate]`.

### 4.3 Entități

Numele claselor și ale proprietăților sunt în română, camelCase; `SnakeNamingStrategy` le mapează pe coloanele din `schema.sql`.

| Entitate | Tabelă | Modul | Relații declarate |
|---|---|---|---|
| `Utilizator` | `utilizatori` | utilizatori | `medic` (ManyToOne → Medic, nullable) |
| `Proprietar` | `proprietari` | proprietari | `animale` (OneToMany) |
| `Specie` | `specii` | specii | — |
| `Animal` | `animale` | animale | `proprietar`, `specie` (ManyToOne) |
| `Medic` | `medici` | medici | — |
| `Serviciu` | `servicii` | servicii | — |
| `Medicament` | `medicamente` | medicamente | — |
| `Programare` | `programari` | programari | `animal`, `medic`, `creatDe` (ManyToOne → Utilizator) |
| `Consultatie` | `consultatii` | consultatii | `programare` (OneToOne, nullable), `animal`, `medic`, `serviciiPrestate`, `prescriptii`, `vaccinari` (OneToMany) |
| `ServiciuPrestat` | `servicii_prestate` | consultatii | `consultatie`, `serviciu` |
| `Prescriptie` | `prescriptii` | consultatii | `consultatie`, `medicament` |
| `Vaccinare` | `vaccinari` | vaccinari | `animal`, `medicament`, `consultatie` (nullable) |
| `Factura` | `facturi` | facturi | `consultatie` |

Reguli pentru entități:

- Cheia primară: `@PrimaryGeneratedColumn('identity', { generatedIdentity: 'BY DEFAULT' }) id: number;`
- Fiecare cheie străină are **și** coloana scalară (`proprietarId: number`) **și** relația (`@ManyToOne(...) @JoinColumn({ name: 'proprietar_id' }) proprietar: Proprietar`). Serviciile scriu prin coloana scalară.
- Tipurile coloanelor sunt explicite (`type: 'varchar', length: 60`, `type: 'timestamptz'`, `type: 'date'`, `type: 'numeric', precision: 10, scale: 2, transformer: decimalTransformer`).
- Coloanele `date` sunt `string` în TypeScript (`'YYYY-MM-DD'`), nu `Date`, ca să nu apară decalaje de fus orar.
- Câmpurile de tip „enum” sunt `varchar` cu tipul din `@vetcare/shared` (`status: StatusProgramare`).
- `parolaHash` are `select: false`.
- Tabelul `programari` are coloana `dataOraSfarsit`; `durataMin` nu e coloană, se calculează în răspunsuri.

## 5. Convenții

### 5.1 Denumiri

| Ce | Convenție | Exemplu |
|---|---|---|
| Concepte de domeniu (entități, DTO-uri, câmpuri JSON, rute) | română, fără diacritice | `Programare`, `dataOra`, `/api/programari` |
| Cod tehnic (metode, utilitare, variabile tehnice) | engleză | `findAll`, `paginate`, `isWithinBusinessHours` |
| Rute API | plural, kebab-case | `/api/servicii-prestate` nu există; liniile sunt sub `/api/consultatii/:id/servicii` |
| Acțiuni care schimbă starea | `POST /resursa/:id/<verb>` | `POST /api/facturi/:id/plateste` |
| Câmpuri JSON | camelCase | `pretAplicat`, `stocCurent` |
| Fișiere | kebab-case | `create-programare.dto.ts` |
| Componente React | PascalCase | `ProgramareFormModal.tsx` |

### 5.2 Timp și fus orar

- Momentele (`timestamptz`) circulă în JSON ca ISO 8601 UTC (`2026-11-10T07:00:00.000Z`).
- Zilele (`date`) circulă ca `YYYY-MM-DD`.
- Toate regulile legate de ziua sau ora din clinică (program de lucru, „azi”, filtre pe zile) folosesc fusul `Europe/Bucharest` (`FUS_ORAR` din shared), indiferent de fusul serverului.
- Filtrele `de` / `pana` din API sunt zile `YYYY-MM-DD`, ambele **inclusive**.
- Afișare: dată `DD.MM.YYYY`, dată și oră `DD.MM.YYYY HH:mm`, oră `HH:mm`, ziua săptămânii în română.

### 5.3 Bani și cantități

- Bani: `numeric(10,2)` în baza de date, `number` în JSON, rotunjire la 2 zecimale doar la calcul, în SQL sau cu helper.
- Afișare: `1.234,50 lei` (`Intl.NumberFormat('ro-RO', { minimumFractionDigits: 2, maximumFractionDigits: 2 })` + ` lei`).
- Prețurile sunt finale (TVA inclus); aplicația nu calculează TVA.
- Cantitățile de medicament acceptă două zecimale și se afișează cu unitatea de măsură (`14 buc`, `2,5 ml`).

### 5.4 Erori

Toate erorile API au forma:

```json
{ "statusCode": 409, "message": "Medicul are deja o programare în intervalul ales.", "error": "Conflict" }
```

Erorile de validare (400) au în plus `errors`, un obiect câmp → primul mesaj:

```json
{ "statusCode": 400, "message": "Datele trimise nu sunt valide.", "error": "Bad Request",
  "errors": { "telefon": "Telefonul trebuie să aibă între 10 și 15 cifre." } }
```

`ValidationPipe` global: `whitelist: true`, `forbidNonWhitelisted: true`, `transform: true`, cu `exceptionFactory` care produce formatul de mai sus. Mesajele `class-validator` sunt scrise explicit în română pe fiecare decorator.

`DatabaseExceptionFilter` traduce erorile PostgreSQL ajunse până la controller:

| Cod PG | HTTP | Mesaj |
|---|---|---|
| `23505` unique | 409 | După constrângere: `uq_animale_microcip` → „Există deja un animal cu acest microcip.”; `uq_utilizatori_email` → „Există deja un cont cu acest email.”; `uq_servicii_denumire`, `uq_medicamente_denumire`, `uq_specii_denumire` → „Există deja o înregistrare cu această denumire.”; `uq_servicii_prestate` → „Serviciul este deja adăugat; modificați cantitatea.”; `uq_facturi_consultatie_activa` → „Consultația are deja o factură activă.”; altfel „Înregistrarea există deja.” |
| `23503` foreign key la ștergere | 409 | „Înregistrarea este folosită în alte evidențe și nu poate fi ștearsă. O puteți dezactiva.” |
| `23503` foreign key la inserare | 400 | „Una dintre înregistrările selectate nu există.” |
| `23P01` exclusion | 409 | „Medicul are deja o programare în intervalul ales.” |
| `23514` check | 400 | După constrângere: `chk_medicamente_stoc` → „Stoc insuficient.”; altfel „Datele încalcă o regulă de validare.” |

Serviciile verifică regulile **înainte** de scriere și aruncă excepții Nest cu mesajele din secțiunea 7; filtrul este plasa de siguranță.

### 5.5 Validări comune

| Câmp | Regulă | Mesaj |
|---|---|---|
| Telefon | după eliminarea spațiilor: `^\+?[0-9]{10,15}$` | Telefonul trebuie să aibă între 10 și 15 cifre. |
| Email | format email, max 120, salvat cu litere mici | Adresa de email nu este validă. |
| Microcip | `^[0-9]{15}$` | Microcipul trebuie să aibă exact 15 cifre. |
| Parolă | `^(?=.*[A-Za-z])(?=.*\d).{8,72}$` (72 = limita bcrypt) | Parola trebuie să aibă minim 8 caractere, cu cel puțin o literă și o cifră. |
| Nume, prenume | trim, 2–60 caractere | Numele trebuie să aibă între 2 și 60 de caractere. |
| Prețuri | ≥ 0, max 2 zecimale, max 99 999 999,99 | Prețul trebuie să fie un număr pozitiv, cu cel mult două zecimale. |

Șirurile primite se taie la capete (`trim`); un șir gol într-un câmp opțional devine `null`.

### 5.6 Paginare, sortare, căutare

Listele paginate primesc `page` (implicit 1), `pageSize` (implicit 20, max 100), `sort` (nume de câmp din lista albă a endpoint-ului), `order` (`asc` | `desc`), `search` (text liber, căutare `ILIKE` fără diacritice-sensitive pe câmpurile indicate în `docs/API.md`). Răspuns:

```json
{ "items": [], "total": 0, "page": 1, "pageSize": 20 }
```

Căutarea ignoră diacriticele și majusculele: condiția este `unaccent(lower(câmp)) LIKE unaccent(lower(:q))`, cu `:q = '%' + termen + '%'` (extensia `unaccent` e creată în `schema.sql`). Mai mulți termeni separați prin spațiu trebuie să se potrivească toți (de exemplu „ion pop” găsește „Popescu Ion”).

### 5.7 Calitatea codului

- Fără `any` explicit; fără `console.log` în codul livrat (API: `Logger` din Nest).
- Logica de business stă în servicii, nu în controllere; controllerele doar validează, autorizează și deleagă.
- Operațiile care ating mai multe tabele (stoc, facturi, consultație din programare) rulează într-o singură tranzacție (`dataSource.transaction`).
- Fiecare endpoint are decoratori Swagger (`@ApiTags`, `@ApiOperation`, `@ApiBearerAuth`).

## 6. Roluri și permisiuni

Autorizarea se verifică în backend (`@Roles(...)` + `RolesGuard` global). Frontend-ul doar ascunde ce nu e permis. Toate rutele cer autentificare, cu excepția `POST /api/auth/login`.

Legendă: **C** creare, **R** citire, **U** modificare, **D** ștergere sau dezactivare, — fără acces.

| Resursă | admin | receptie | medic |
|---|---|---|---|
| Utilizatori | CRUD | — | — |
| Specii | CRUD | R | R |
| Proprietari, animale | CRUD | CRUD | R |
| Medici | CRUD | R | R |
| Servicii, medicamente (catalog) | CRUD | R | R |
| Intrare în stoc | C | C | — |
| Ajustare stoc | U | — | — |
| Programări | CRUD | CRUD | R (doar ale lui) |
| Consultații | CRUD (orice medic) | R | C, R (toate), U (doar ale lui) |
| Vaccinări externe | CRUD | CRUD | CRUD |
| Facturi: emitere, încasare | C, U | C, U | R |
| Facturi: anulare | U | — | — |
| R1 Fișa pacientului | R | R | R |
| R2 Rapeluri | R | R | R |
| R3 Încasări | R | — | — |
| R4 Ocupare medici | R | — | — |
| R5 Stoc și consum | R | R | R |
| R6 Statistici specii | R | — | R |
| Tablou de bord | varianta admin | varianta recepție | varianta medic |

„Doar ale lui” = `utilizator.medicId === resursa.medicId`; altfel 403 cu mesajul „Puteți modifica doar consultațiile proprii.” sau „Puteți vedea doar programările proprii.”.

## 7. Reguli de business

Fiecare regulă are un cod (BR-xx) folosit în teste și în PR-uri. „Unde” spune cine o aplică: **DB** = constrângere în `schema.sql`, **API** = serviciu NestJS, **UI** = frontend.

### 7.1 Proprietari, animale, nomenclatoare

| Cod | Regulă | Unde | Eroare |
|---|---|---|---|
| BR-01 | Un animal are exact un proprietar; un proprietar poate avea oricâte animale. | DB | — |
| BR-02 | Microcipul este opțional; dacă există, are 15 cifre și este unic. | DB, API, UI | 409 „Există deja un animal cu acest microcip.” |
| BR-03 | Data nașterii nu poate fi în viitor. | API, UI | 400 „Data nașterii nu poate fi în viitor.” |
| BR-04 | Înregistrările cu istoric nu se șterg: proprietarii, animalele, medicii, serviciile, medicamentele și utilizatorii se **dezactivează** (`activ = false`). Ștergerea fizică (`DELETE`) e permisă doar dacă înregistrarea nu e referită nicăieri. | API | 409 (vezi 5.4) |
| BR-05 | Nu se poate dezactiva un proprietar, un animal sau un medic care are programări viitoare cu status `programata` (pentru proprietar: ale oricărui animal al lui). | API | 409 „Există programări viitoare. Anulați-le înainte de dezactivare.” |
| BR-06 | Înregistrările inactive nu apar în selectoarele pentru date noi, dar rămân vizibile în istoric și în rapoarte. Listele afișează implicit doar activele, cu filtru pentru toate. | API, UI | — |
| BR-07 | O specie poate fi ștearsă doar dacă nu are animale. | API, DB | 409 |

### 7.2 Programări

| Cod | Regulă | Unde | Eroare |
|---|---|---|---|
| BR-10 | Programul clinicii: luni–vineri, 09:00–17:00, ora României. O programare începe și se termină în aceeași zi, în acest interval. | API, UI | 400 „Programarea trebuie să fie de luni până vineri, între 09:00 și 17:00.” |
| BR-11 | Ora de început este multiplu de 15 minute; durata este între 15 și 240 de minute, multiplu de 15. `dataOraSfarsit = dataOra + durataMin`. | API, UI | 400 „Ora și durata trebuie să fie multipli de 15 minute.” |
| BR-12 | O programare nouă sau mutată nu poate începe în trecut. | API, UI | 400 „Programarea nu poate fi în trecut.” |
| BR-13 | Un medic nu are două programări active (`programata`, `efectuata`) suprapuse. Intervalele sunt `[început, sfârșit)`, deci 09:00–09:30 și 09:30–10:00 nu se suprapun. API-ul verifică înainte de scriere; constrângerea de excludere din DB e garanția finală. | DB, API | 409 „Medicul are deja o programare în intervalul ales.” |
| BR-14 | Animalul și medicul trebuie să fie activi. | API | 400 „Animalul sau medicul selectat este inactiv.” |
| BR-15 | Tranziții de status permise (orice altceva → 409 „Tranziție de status nepermisă.”): `programata → efectuata` (doar prin deschiderea consultației), `programata → anulata` (oricând), `programata → neprezentat` (doar după ora de început). `efectuata`, `anulata`, `neprezentat` sunt finale. | API | 409 |
| BR-16 | Doar programările `programata` pot fi editate sau mutate. | API, UI | 409 „Doar programările active pot fi modificate.” |

### 7.3 Consultații, prescripții, vaccinări

| Cod | Regulă | Unde | Eroare |
|---|---|---|---|
| BR-20 | Consultația dintr-o programare: programarea are status `programata` și ziua ei este azi sau în trecut; un utilizator cu rolul `medic` poate deschide doar consultații din programările proprii (altfel 403). În aceeași tranzacție, programarea devine `efectuata`, iar consultația preia `animalId` și `medicId` din ea. | API | 409 „Consultația se poate deschide doar pentru o programare activă din ziua curentă sau anterioară.” |
| BR-21 | Consultația de urgență (fără programare): pentru rolul `medic`, `medicId` este al utilizatorului; pentru `admin`, `medicId` este obligatoriu în cerere. `dataOra = now()`. Animalul și medicul trebuie să fie activi. | API | 400 |
| BR-22 | O programare are cel mult o consultație. | DB | 409 „Programarea are deja o consultație.” |
| BR-23 | Doar medicul consultației sau un admin o poate modifica. | API | 403 „Puteți modifica doar consultațiile proprii.” |
| BR-24 | O consultație închisă (`inchisa = true`) nu se mai modifică: nici datele clinice, nici liniile. | API, UI | 409 „Consultația este închisă.” |
| BR-25 | Închiderea cere diagnostic completat și cel puțin un serviciu prestat. Setează `dataInchiderii = now()`. | DB, API | 400 „Completați diagnosticul și adăugați cel puțin un serviciu înainte de închidere.” |
| BR-26 | Redeschiderea e permisă doar dacă nu există factură activă (`emisa` sau `platita`). Golește `dataInchiderii`. | API | 409 „Consultația are o factură activă. Factura trebuie anulată înainte de redeschidere.” |
| BR-27 | La adăugarea unui serviciu, `pretAplicat = serviciu.pret` din acel moment; la adăugarea unei prescripții, `pretAplicat = medicament.pretUnitar`. Modificarea ulterioară a prețurilor din catalog nu schimbă consultațiile existente. Serviciile și medicamentele inactive nu pot fi adăugate. | API | 400 „Serviciul sau medicamentul selectat este inactiv.” |
| BR-28 | Același serviciu apare o singură dată pe consultație; se modifică cantitatea (1–99). | DB, API | 409 |
| BR-29 | O prescripție cu `eliberat = true` scade imediat stocul cu `cantitate`, atomic: `UPDATE medicamente SET stoc_curent = stoc_curent - $1 WHERE id = $2 AND stoc_curent >= $1 RETURNING stoc_curent`. Zero rânduri afectate = stoc insuficient. Ștergerea prescripției (cât timp consultația e deschisă) readaugă cantitatea. `cantitate` și `eliberat` nu se modifică după adăugare (se șterge și se adaugă din nou); `doza`, `durataZile`, `instructiuni` se pot modifica. | API (tranzacție) | 409 „Stoc insuficient pentru {denumire}: disponibil {stoc} {unitate}.” |
| BR-30 | Prescripțiile nu pot conține vaccinuri (`esteVaccin = true`); vaccinurile se înregistrează ca vaccinări. | API | 400 „Vaccinurile se înregistrează în secțiunea Vaccinări.” |
| BR-31 | O vaccinare în consultație: medicamentul are `esteVaccin = true`, `dataAdministrarii` = ziua consultației (fus RO), stocul scade cu 1 (atomic, ca la BR-29); ștergerea, cât timp consultația e deschisă, readaugă 1. | API | 400 / 409 |
| BR-32 | `dataRapel`, dacă există, este după `dataAdministrarii`. | DB, API, UI | 400 „Data rapelului trebuie să fie după data administrării.” |
| BR-33 | Vaccinarea externă (făcută în altă clinică) nu are consultație, nu atinge stocul și are `dataAdministrarii` ≤ azi. Doar vaccinările externe se pot șterge din registrul de vaccinări; cele din consultații se șterg din consultație. | API | 409 „Vaccinarea aparține unei consultații și se modifică din consultație.” |
| BR-34 | Prețul vaccinului este inclus în serviciul din categoria `vaccinare`; vaccinul nu se facturează separat. Dacă se adaugă o vaccinare și consultația nu are niciun serviciu din categoria `vaccinare`, UI-ul afișează avertismentul „Adăugați și serviciul de vaccinare, ca să fie facturat.” (fără blocare). | UI | — |
| BR-35 | Greutatea > 0 kg (max 200); temperatura între 30 și 45 °C. | DB, API, UI | 400 |

### 7.4 Facturi

| Cod | Regulă | Unde | Eroare |
|---|---|---|---|
| BR-40 | O factură se emite doar pentru o consultație închisă, fără altă factură activă. | API, DB | 409 „Factura se emite doar pentru o consultație închisă, fără altă factură activă.” |
| BR-41 | `total = Σ(servicii_prestate.cantitate × pret_aplicat) + Σ(prescriptii.cantitate × pret_aplicat, doar eliberat)`, calculat de API la emitere și înghețat în `facturi.total`. | API | — |
| BR-42 | Numărul facturii: `VC-{AAAA}-{NNNNNN}`, unde `AAAA` = anul emiterii (fus RO), iar `NNNNNN` = `nextval('facturi_numar_seq')` cu zerouri în față. Numerotarea e continuă, nu se resetează anual. | API | — |
| BR-43 | Tranziții: `emisa → platita` (recepție, admin; cere `metodaPlata`; setează `dataPlatii = now()`); `emisa → anulata` și `platita → anulata` (doar admin; cere `motivAnulare`, 5–255 caractere). `anulata` e finală. | API, DB | 409 „Tranziție de status nepermisă.” |
| BR-44 | După anularea facturii, consultația poate fi redeschisă și refacturată (o nouă factură, număr nou). | DB (index unic parțial) | — |
| BR-45 | Facturile sunt documente interne, fără valoare fiscală; PDF-ul o menționează. Nu există integrare e-Factura. | — | — |

### 7.5 Stoc

| Cod | Regulă | Unde | Eroare |
|---|---|---|---|
| BR-50 | Stocul nu poate fi negativ. | DB, API | 409 |
| BR-51 | Stocul se modifică doar prin: stocul inițial la crearea medicamentului, intrare în stoc (`cantitate > 0`), ajustare de inventar (admin, `stocNou ≥ 0`, motiv obligatoriu), prescripții eliberate și vaccinări în consultații. `PATCH /medicamente/:id` nu acceptă `stocCurent`. | API | — |
| BR-52 | Starea stocului: `critic` dacă `stocCurent < stocMinim`, `atentie` dacă `stocCurent < 1,5 × stocMinim`, altfel `ok` (view-ul `v_stoc_medicamente`). | DB | — |

### 7.6 Utilizatori și autentificare

| Cod | Regulă | Unde | Eroare |
|---|---|---|---|
| BR-60 | Emailul este unic și se salvează cu litere mici. | DB, API | 409 |
| BR-61 | Un cont cu rolul `medic` e legat de un medic activ care nu are alt cont; conturile `admin` și `receptie` nu au medic. | DB, API | 400 „Selectați un medic activ fără cont.” |
| BR-62 | Parolele se salvează ca hash bcrypt (cost 10) și respectă regula din 5.5. | API | 400 |
| BR-63 | Un cont inactiv nu se poate autentifica. Mesajul de eroare la login nu dezvăluie dacă emailul există. | API | 401 „Email sau parolă incorecte.” / 403 „Contul este dezactivat.” |
| BR-64 | Un admin nu își poate dezactiva propriul cont și nu își poate schimba propriul rol. | API | 409 „Nu vă puteți dezactiva sau schimba rolul propriului cont.” |
| BR-65 | Token-ul JWT expiră după `JWT_EXPIRES_IN` (8h). La 401, frontend-ul șterge sesiunea și trimite la `/login`, păstrând ruta curentă pentru revenire. | API, UI | 401 |

## 8. Testare

### 8.1 Backend — teste unitare (Jest)

Obligatorii pentru serviciile cu reguli, cu repository-uri și `DataSource` simulate:

| Fișier | Acoperă |
|---|---|
| `programari.service.spec.ts` | BR-10, BR-11, BR-12, BR-13 (verificarea suprapunerii), BR-15, BR-16 |
| `consultatii.service.spec.ts` | BR-20, BR-23, BR-24, BR-25, BR-26, BR-29, BR-30, BR-31 |
| `facturi.service.spec.ts` | BR-40, BR-41, BR-42, BR-43 |
| `utilizatori.service.spec.ts` | BR-61, BR-62, BR-64 |
| `common/time.spec.ts` | programul clinicii la granițe (08:59, 09:00, 16:45 + 15 min, 17:00, sâmbătă), trecerea la ora de vară/iarnă |

### 8.2 Backend — teste e2e (supertest, baza `vetcare_test`)

`test/setup.ts` resetează schema, rulează migrările și un seed minimal (1 admin, 1 recepție, 1 medic, 2 specii, 1 proprietar, 1 animal, 2 servicii, 2 medicamente dintre care un vaccin). Scenarii:

1. Login corect, login greșit (401), acces fără token (401), acces cu rol greșit (403).
2. Programare: creare reușită; suprapunere (409); în afara programului (400); în trecut (400).
3. Fluxul complet: programare (azi) → consultație → servicii + prescripție eliberată (stocul scade) → vaccinare (stocul scade cu 1) → închidere → factură (totalul corect) → plată → apare în `GET /api/rapoarte/incasari`.
4. Prescripție peste stoc (409, stocul nemodificat).
5. Anulare factură de către recepție (403) și de către admin (200), apoi redeschiderea consultației.

### 8.3 Frontend (Vitest)

Teste pentru `utils/format.ts` (bani, date, vârstă), `utils/csv.ts` (ghilimele, separator `;`, BOM) și `utils/errors.ts` (maparea erorilor API pe câmpurile formularului).

### 8.4 Testare manuală

Scenariul de demo din secțiunea 9.3 se parcurge înainte de fiecare milestone.

## 9. Planul de implementare

### 9.1 Faze

Fazele se fac în ordine. Fiecare are criterii de acceptanță („Gata când”).

#### F0 — Monorepo și infrastructură

- Structura din secțiunea 3, toate fișierele de la rădăcină, `packages/shared` complet (fără `api-types.ts`, care se completează pe măsură ce apar endpoint-urile).
- NestJS gol cu `/api/health` (`{ "status": "ok", "db": "ok" }`, verifică `SELECT 1`), Swagger la `/api/docs`.
- React gol cu Mantine, router și pagina „Autentificare” (fără logică).
- `docker-compose.yml` cu serviciul `db` (serviciile `api` și `web` vin în F9).
- ESLint, Prettier, `README.md` cu pașii de pornire.

**Gata când:** `pnpm install && pnpm db:up && pnpm dev` pornește ambele aplicații; `pnpm lint`, `pnpm typecheck`, `pnpm build` trec.

#### F1 — Baza de date, entități, seed

- Migrările `InitialSchema` și `ReportViews` din `schema.sql`.
- Toate cele 13 entități (secțiunea 4.3) și modulele lor goale înregistrate în `AppModule`.
- `decimalTransformer`, `DatabaseExceptionFilter`, `paginate()`, `time.ts`.
- Scriptul de seed complet, conform `docs/SEED.md`; `db:reset`.

**Gata când:** `pnpm db:reset` rulează fără erori pe o bază goală; interogările de verificare din `docs/SEED.md` §9 dau valori în intervalele indicate; `SELECT * FROM v_rapeluri` întoarce rânduri.

#### F2 — Autentificare, utilizatori, aplicația de bază

- Backend: modulul `auth` (login, me, schimbare parolă), `JwtAuthGuard` și `RolesGuard` globale, `@Public()`, `@Roles()`, `@CurrentUser()`; modulul `utilizatori` (M10, partea de conturi).
- Frontend: `AuthContext`, pagina de login, `AppLayout` cu meniul pe roluri, pagina de profil, pagina M10 utilizatori, infrastructura din `docs/UI.md` §3 și componentele comune din `docs/UI.md` §4.

**Gata când:** cele trei conturi demo intră și văd meniul rolului lor; o rută interzisă dă 403 în API și pagina „Acces interzis” în UI; testele BR-61–BR-64 trec.

#### F3 — Nomenclatoare (M3, M4, M5, M10 specii)

- CRUD medici, servicii, medicamente (cu intrare în stoc și ajustare), specii.

**Gata când:** toate cele patru machete funcționează cap-coadă, cu validări, căutare, filtre, paginare și dezactivare.

#### F4 — Proprietari și animale (M1, M2)

- CRUD proprietari și animale, pagina de detaliu a proprietarului, căutare după nume, telefon și microcip.
- `/animale/:id` cu antetul pacientului și secțiunile goale (se completează în F8).

**Gata când:** se poate adăuga un proprietar cu două animale, edita, căuta după telefon, dezactiva (cu BR-05).

#### F5 — Programări (M6)

- API complet pentru programări (BR-10–BR-16).
- Calendarul FullCalendar: creare prin selecție, mutare prin drag & drop, redimensionare, filtru pe medici, panou de detalii, acțiuni de status.

**Gata când:** testele din 8.1 pentru programări trec; suprapunerea și ora din afara programului sunt refuzate cu mesaje clare în UI.

#### F6 — Consultații și vaccinări (M7, M8)

- API consultații cu liniile lor (servicii, prescripții, vaccinări), închidere, redeschidere (BR-20–BR-35).
- Ecranul M7 complet; lista de consultații; registrul de vaccinări M8 (inclusiv externe).

**Gata când:** fluxul programare → consultație → linii → închidere funcționează; stocul scade și revine corect; testele BR-2x și BR-3x trec.

#### F7 — Facturi (M9) — **milestone Nota 1**

- API facturi (BR-40–BR-45), PDF-ul facturii.
- Lista facturilor, detaliul, emiterea din consultație, încasarea, anularea.

**Gata când:** toate machetele M1–M10 funcționează cap-coadă și scenariul 9.3 (pașii 1–7) merge fără erori. Aceasta este starea pentru Nota 1.

#### F8 — Rapoarte R1–R6

- Endpoint-urile și ecranele din `docs/RAPOARTE.md`, graficele, PDF-ul fișei pacientului, exportul CSV.

**Gata când:** fiecare raport afișează date corecte pe seed (verificate cu interogările din `docs/RAPOARTE.md`), cu filtre, grafice și export.

#### F9 — Tablou de bord, finisare, testare, Docker

- Tabloul de bord pe roluri.
- Testele e2e din 8.2 și cele frontend din 8.3.
- Serviciile `api` și `web` în `docker-compose.yml`, Dockerfile-urile, `nginx.conf`.
- Revizia UI: stări de încărcare, stări goale, mesaje de eroare, mod întunecat, afișare pe ecran îngust (≥ 375 px).

**Gata când:** `docker compose up --build` pe o mașină curată pornește aplicația completă cu date demo la http://localhost:8080; scenariul 9.3 complet merge; toate testele trec.

### 9.2 Calendar orientativ

| Faza | Săptămâna semestrului |
|---|---|
| F0, F1 | S3 |
| F2, F3 | S4 |
| F4, F5 | S5 |
| F6, F7 | S6 → Nota 1 |
| F8 | S7–S9 |
| F9 | S10–S11 → aplicație completă pentru susținere |

### 9.3 Scenariul de demo (testul de acceptanță final)

1. Login ca **recepție**: tabloul de bord arată programările de azi și rapelurile.
2. Adaugă proprietarul „Marin Ioana”, telefon 0722 123 456, cu pisica „Tigrișor” (microcip `642093100000777`).
3. Programează-l la un medic, azi, la primul interval liber de 30 de minute; încearcă și o programare suprapusă (refuzată).
4. Login ca **medicul** respectiv: deschide consultația din programare, completează greutatea, temperatura, diagnosticul; adaugă „Consultație generală”, „Vaccinare”, vaccinul Purevax RCPCh cu rapel peste un an și o prescripție eliberată de Meloxicam; închide consultația.
5. Login ca **recepție**: emite factura, verifică totalul, încasează cu cardul, descarcă PDF-ul.
6. Verifică stocul vaccinului și al Meloxicamului (au scăzut).
7. Încearcă o prescripție peste stoc: mesaj „Stoc insuficient…”.
8. Login ca **admin**: R3 arată încasarea; R2 arată rapeluri; R5 arată stocurile critice; R4 și R6 au grafice; fișa pacientului „Tigrișor” se exportă în PDF.
9. Admin anulează factura cu motiv; medicul redeschide consultația.

## 10. Abateri față de documentul de analiză

Proiectarea a rafinat câteva detalii din etapa 1. Brief-ul are prioritate; documentul de analiză poate fi actualizat ulterior.

| Zonă | Analiza | Brief-ul | Motiv |
|---|---|---|---|
| Acces la date | Prisma | TypeORM 0.3 | Decizia dezvoltatorului |
| Organizare | — | Monorepo pnpm + Turborepo, pachet `@vetcare/shared` | Tipuri și constante comune între API și web |
| `programari` | `durata_min` | `data_ora_sfarsit` (durata se calculează) | `timestamptz + interval` nu e `IMMUTABLE` și nu poate intra în constrângerea de excludere |
| `prescriptii` | — | coloana `eliberat` | Distinge medicamentele date din clinică (stoc, factură) de rețete |
| `facturi` | `consultatie_id UNIQUE` | unic doar printre facturile neanulate; coloana `motiv_anulare` | Permite refacturarea după anulare |
| `utilizatori` | — | coloana `nume_complet` | Afișarea conturilor de recepție și admin |
| `vaccinari` | — | `data_rapel` opțională; coloana `observatii` | Vaccinuri fără rapel; clinica externă |
| `servicii` | `categorie` text | listă închisă de 8 categorii | Rapoarte pe categorii consistente |
| `proprietari`, `medici`, `medicamente` | — | `observatii`, `creat_la`, `activ` unde lipseau | Dezactivare uniformă (BR-04) |
| Program clinică | nespecificat | L–V, 09:00–17:00 | Necesar pentru BR-10 și gradul de ocupare (R4) |

## 11. În afara scopului

Nu se implementează: cont pentru proprietari, notificări SMS sau email, plăți online, integrare e-Factura sau case de marcat, mai multe clinici, istoricul mișcărilor de stoc (tabel separat), loturi și termene de expirare pentru medicamente, internare cu paturi, upload de fișiere (radiografii), internaționalizare (aplicația e doar în română), aplicație mobilă nativă.
