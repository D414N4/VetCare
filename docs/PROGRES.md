# Progres VetCare

## F0 — Monorepo și infrastructură

Status: **gata**

- [x] Citirea integrală a instrucțiunilor, brief-ului, schemei, API, UI și seed; PDF factură și CSV.
- [x] Toolchain local Node 22 și pnpm 10; monorepo și configurații comune.
- [x] Pachet shared: constante, etichete, clinică și validări.
- [x] API health cu verificare reală a bazei; Swagger.
- [x] React, Mantine, router și pagina de autentificare.
- [x] PostgreSQL 16 în proiectul Compose `vetcare`, bind mount local și baza de test.
- [x] README cu pașii de pornire.
- [x] Verificări: install, db:up, dev, health, browser, lint, typecheck, test, build.
- [x] Revizie independentă și remedierea constatărilor.
- [x] Commit de închidere și tag `faza-F0`.

### Gata când

- [x] `pnpm install && pnpm db:up && pnpm dev` pornește ambele aplicații.
- [x] `pnpm lint`, `pnpm typecheck`, `pnpm test`, `pnpm build` trec.

Verificări efectuate (2026-11-10):

- Node 22.23.4, pnpm 10.15.1, TypeScript 5.9.3; instalare locală reușită.
- `docker compose up -d --wait db`: healthy, PostgreSQL 16.15; `SELECT 1` în `vetcare_test`: 1.
- `pnpm dev`: API 3000 și Vite 5173 active.
- `GET /api/health`: 200, `{"status":"ok","db":"ok"}`; `/api/docs-json`: 200.
- `/login`: 200, verificată în browserul integrat; zero erori/avertismente după remedierea
  montării scriptului Mantine și a fallback-ului router-ului.
- `pnpm lint && pnpm typecheck && pnpm test && pnpm build`: cod 0.
  8 teste trecute (API 5, shared 2, web 1). La 375 px nu există depășire orizontală.
  Logurile locale sunt în `.tmp/F0-{lint,typecheck,test,build}.log`.
- Revizie independentă `revizie-F0`: fără probleme semnificative rămase.

Probleme rămase: niciuna în F0.

## F1 — Baza de date, entități, seed

Status: **în lucru**

- [x] Migrări inline `InitialSchema` și `ReportViews`, identice cu schema de referință.
- [x] Cele 13 entități și modulele de domeniu înregistrate.
- [ ] DataSource CLI, reset protejat în producție, migrare la pornire și seed exportabil.
- [x] Transformator zecimal, conversie SQL numerică, paginare/căutare și helperi de timp RO.
- [x] ValidationPipe în română și filtrul erorilor PostgreSQL.
- [ ] Seed determinist complet cu liste și generatoare separate; verificări automate §9.
- [ ] Teste pentru transformări, fus orar, filtre și regulile DB implementate.
- [ ] `db:reset` pe bază goală, repetare deterministă și interogările de acceptanță.
- [ ] Health și Swagger reale, frontend fără regresii; lint/typecheck/test/build.
- [ ] Revizie independentă, remedieri, commit final și tag `faza-F1`.

### Gata când

- [ ] `pnpm db:reset` reușește pe bază goală.
- [ ] Toate interogările `SEED.md` §9 respectă pragurile exacte.
- [ ] `SELECT * FROM v_rapeluri` întoarce rânduri.

Verificări efectuate:

- Faza și cerințele TypeORM recitite după închiderea F0.
- `pnpm db:migrate`: cele două migrări aplicate pe baza goală; 13 tabele și 6 view-uri,
  fus `Europe/Bucharest`.
- Ciclu migrare → revert view-uri → revert schemă → remigrare în `vetcare_test`: cod 0.
- Comparație nedistructivă `createSchemaBuilder().log()` cu DB reală: 13 entități,
  **zero diferențe** de schemă.
- Testul de identitate compară exact ambele SQL-uri inline cu `docs/schema.sql`: trecut.
- 29 teste de helperi trecute: fus orar inclusiv zile de 23/25 ore, paginare, sortare
  pe listă albă, căutare parametrizată, normalizare și erori exacte.
- Lint-ul integrării: cod 0. Typecheck-ul intermediar a semnalat doar fișierul seed
  încă în construcție; verificarea integrală se repetă după integrarea seed-ului.

Probleme rămase: finalizarea seed-ului și verificările integrale de închidere F1.

## F2 — Autentificare, utilizatori, aplicația de bază

Status: **neînceput**

## F3 — Nomenclatoare

Status: **neînceput**

## F4 — Proprietari și animale

Status: **neînceput**

## F5 — Programări

Status: **neînceput**

## F6 — Consultații și vaccinări

Status: **neînceput**

## F7 — Facturi / Nota 1

Status: **neînceput**
