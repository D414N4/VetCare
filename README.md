# VetCare

Aplicație pentru gestiunea unei clinici veterinare. Specificația este în [docs/BRIEF.md](docs/BRIEF.md);
starea implementării și verificările sunt în [docs/PROGRES.md](docs/PROGRES.md).

## Cerințe

- Node.js 22 LTS (minimum 22.13), pnpm 10, Docker cu Compose.
- Porturile locale 5432, 3000 și 5173 libere.

## Pornire în dezvoltare

```bash
cp apps/api/.env.example apps/api/.env
pnpm install
pnpm db:up
# De la F1: pnpm db:reset
pnpm dev
```

Web: http://localhost:5173 · API: http://localhost:3000/api/health ·
Swagger: http://localhost:3000/api/docs.

PostgreSQL 16 rulează numai în proiectul Compose `vetcare`; datele sunt în
`.docker-data/postgres` (necomise). La prima pornire se creează și `vetcare_test`.

### Toolchain exclusiv local (opțional)

Dacă Node 22 și pnpm 10 nu sunt disponibile, se pot instala local în `.tmp/toolchain`,
fără instalări globale. În această sesiune au fost provisionate astfel. Activați-le
pentru terminalul curent:

```bash
export PATH="$PWD/.tmp/toolchain/node_modules/.bin:$PATH"
node --version
pnpm --version
```

Cache-urile și store-ul sunt locale și ignorate de git. Nu comiteți `.env`.

## Verificare

```bash
pnpm lint && pnpm typecheck && pnpm test && pnpm build
```

## Convenții

Browserul utilizatorilor clinicii este configurat în fusul `Europe/Bucharest`
(calendarul FullCalendar folosește fusul local). API-ul transmite momente UTC și
zile `YYYY-MM-DD`; prețurile sunt finale, în lei.

F0–F7 sunt livrate succesiv, cu tag-urile `faza-F0` … `faza-F7`; milestone-ul final
verificat va avea tag-ul `nota-1`. Rapoartele complete și distribuția Docker a
aplicațiilor apar în F8–F9, nu fac parte din acest milestone.
