# Instrucțiuni pentru GitHub Copilot — VetCare

VetCare este o aplicație web de gestiune pentru o clinică veterinară: monorepo pnpm + Turborepo cu `apps/api` (NestJS 11, TypeORM 0.3, PostgreSQL 16), `apps/web` (React 19, Vite 7, Mantine 8) și `packages/shared`.

## Citește înainte de orice modificare

1. `docs/BRIEF.md` — produsul, stack-ul, structura, convențiile, rolurile, regulile de business (BR-xx), fazele F0–F9.
2. `docs/schema.sql` — sursa de adevăr a bazei de date.
3. După zona în care lucrezi: `docs/API.md`, `docs/UI.md`, `docs/RAPOARTE.md`, `docs/SEED.md`.

Dacă brief-ul și codul existent se contrazic, urmează brief-ul și semnalează diferența în PR.

## Reguli de lucru

- O fază (F0–F9 din `docs/BRIEF.md` §9) per sarcină / PR. Respectă ordinea fazelor.
- Nu adăuga câmpuri, rute, roluri sau dependențe care nu sunt în brief. Pachete interzise: Prisma, Sequelize, Next.js, Redux, MUI, Tailwind, Moment.js, Passport.
- Păstrează versiunile majore din `docs/BRIEF.md` §2 (de exemplu TypeScript 5.9, nu 6 sau 7; TypeORM 0.3; Mantine 8).
- Baza de date se schimbă doar prin migrări TypeORM noi **și** actualizarea `docs/schema.sql`. Niciodată `synchronize: true`.
- `src/database/pg-types.ts` (coloanele `date` rămân text) se importă primul în `main.ts`, `data-source.ts`, `seed.ts` și în setup-ul testelor.
- Logica de business stă în servicii; operațiile pe mai multe tabele (stoc, facturi, consultație din programare) rulează în tranzacții.
- Fiecare regulă BR-xx implementată are test unitar care o numește în descriere (`it('BR-13: refuză programările suprapuse', …)`).
- Fără `any`, fără `console.log` în codul livrat.

## Convenții

- Domeniul în română fără diacritice (`Programare`, `dataOra`, `/api/programari`); codul tehnic în engleză (`findAll`, `paginate`).
- Textul pentru utilizator în română **cu** diacritice corecte (ș, ț cu virgulă).
- Timp: `timestamptz` ca ISO UTC în JSON, `date` ca `YYYY-MM-DD`; regulile de zi și oră folosesc `Europe/Bucharest`.
- Bani: `numeric(10,2)` → `number` în JSON; afișare `1.234,50 lei`.
- Erorile API au forma din `docs/BRIEF.md` §5.4, cu mesajele exacte din specificație.

## Înainte de a încheia o sarcină

```bash
pnpm lint && pnpm typecheck && pnpm test && pnpm build
```

Bifează în descrierea PR-ului criteriile „Gata când” ale fazei și listează „Decizii luate” pentru orice detaliu pe care brief-ul nu l-a acoperit.
