# VetCare

Aplicație pentru gestiunea unei clinici veterinare. Specificația este în [docs/BRIEF.md](docs/BRIEF.md);
starea implementării și verificările sunt în [docs/PROGRES.md](docs/PROGRES.md).

## Cerințe

- Node.js 24 LTS, pnpm 12, Docker cu Compose.
- Porturile locale 5432, 3000 și 5173 libere.

## Pornire în dezvoltare

```bash
cp apps/api/.env.example apps/api/.env
pnpm install
pnpm db:up
pnpm db:reset
pnpm dev
```

Web: http://localhost:5173 · API: http://localhost:3000/api/health ·
Swagger: http://localhost:3000/api/docs.

PostgreSQL 16 rulează numai în proiectul Compose `vetcare`; datele sunt în
`.docker-data/postgres` (necomise). La prima pornire se creează și `vetcare_test`.

### Toolchain exclusiv local (opțional)

Dacă Node 24 și pnpm 12 nu sunt disponibile, instalați-le exclusiv în proiect:

```bash
npm install --prefix .tmp/toolchain --cache .tmp/npm-cache --no-audit --no-fund node@24 pnpm@12.18.0
```

Dacă npm raportează blocarea scripturilor de instalare ale pachetelor `node` și `pnpm`,
aprobați numai aceste pachete:
`npm install-scripts approve node pnpm --prefix .tmp/toolchain --cache .tmp/npm-cache`.
Activați toolchain-ul pentru terminalul curent:

```bash
export PATH="$PWD/.tmp/toolchain/node_modules/.bin:$PATH"
export pnpm_config_state_dir="$PWD/.tmp/pnpm-state"
node --version
pnpm --version
```

Setările pnpm ale proiectului (store, cache, build-urile permise) sunt în
`pnpm-workspace.yaml`. pnpm 12 citește directorul de stare doar din configurația
globală sau din mediu, de aceea variabila `pnpm_config_state_dir` îl păstrează în proiect.
pnpm refuză instalarea pachetelor publicate cu mai puțin de o zi în urmă
(`minimumReleaseAge`).

Cache-urile și store-ul sunt locale și ignorate de git. Nu comiteți `.env`.

## Baza de date și seed

```bash
pnpm db:migrate  # aplică doar migrările noi, fără synchronize
pnpm db:seed     # acceptă exclusiv o bază migrată și goală
pnpm db:reset    # șterge schema public, migrează și generează datele demo
```

`db:reset` este distructiv pentru baza configurată în `DATABASE_URL` și este refuzat
în `NODE_ENV=production`. Nu îl folosiți pe date reale. Datele demo sunt sintetice,
relative la ziua curentă din România; detaliile sunt în [docs/SEED.md](docs/SEED.md).

Conturile demo:

| Rol           | Email                    | Parolă         |
| ------------- | ------------------------ | -------------- |
| Administrator | `admin@vetcare.ro`       | `Admin123!`    |
| Recepție      | `receptie@vetcare.ro`    | `Receptie123!` |
| Medic         | `ana.popescu@vetcare.ro` | `Medic123!`    |

Ceilalți trei medici activi au aceeași parolă de medic. Contul
`elena.dumitrescu@vetcare.ro` este intenționat dezactivat.

Autentificarea, profilul și administrarea utilizatorilor sunt disponibile din F2.
Tokenul expiră după 8 ore; dezactivarea unui cont îi blochează imediat cererile.
Rolul administrator poate gestiona conturile în `/administrare/utilizatori`.

Din F3, nomenclatoarele sunt disponibile în `/medici`, `/servicii`, `/medicamente`
și `/administrare/specii`. Recepția poate înregistra intrări în stoc; ajustarea
de inventar cere administrator și motiv, păstrat în jurnalul API.

Din F4, `/proprietari` și `/animale` permit căutarea și administrarea evidenței.
Medicii au acces doar pentru citire. Dezactivarea nu șterge istoricul și este
refuzată când există programări viitoare; microcipul este opțional și unic.
Facturile recente și istoricul complet al pacientului se conectează în F7 și F8.

Din F5, calendarul `/programari` permite crearea, editarea, mutarea, redimensionarea,
anularea și marcarea neprezentărilor. Programarea se poate iniția și din fișa
animalului sau detaliul proprietarului. Intervalele libere respectă programul
clinic și rezervările existente; medicii văd numai programările proprii.

Din F6, `/consultatii` permite deschiderea consultației din programare sau de
urgență, examenul clinic cu autosalvare la două secunde, serviciile, prescripțiile,
vaccinările, închiderea și redeschiderea. Medicii pot citi toate consultațiile,
dar le pot modifica numai pe cele proprii; recepția are doar citire.
`/vaccinari` include registrul și vaccinările externe, care nu afectează stocul.

Din F7, `/facturi` emite facturile consultațiilor închise, le încasează și le
anulează, cu PDF pentru fiecare factură; emiterea și încasarea sunt permise
administratorului și recepției, anularea doar administratorului. Tabloul de bord
`/` arată indicatorii fiecărui rol.

Din F8, meniul „Rapoarte” conține `/rapoarte/rapeluri` (R2), `/rapoarte/incasari`
(R3), `/rapoarte/ocupare` (R4), `/rapoarte/stoc` (R5) și `/rapoarte/specii` (R6);
fișa pacientului (R1) este în `/animale/:id`, cu export PDF. Administratorul vede
toate rapoartele, recepția R1, R2 și R5, iar medicul R1, R2, R5 și R6. Filtrele
stau în URL, perioada are cel mult un an, iar tabelele se exportă CSV (`;`,
UTF-8 cu BOM).

## Verificare

```bash
pnpm lint && pnpm typecheck && pnpm test && pnpm build
pnpm --filter api test:e2e
```

Testele e2e folosesc `DATABASE_URL_TEST`, resetează exclusiv baza `vetcare_test`
și generează un seed minimal; refuză baza principală și `NODE_ENV=production`.

## Convenții

Browserul utilizatorilor clinicii este configurat în fusul `Europe/Bucharest`.
Calendarul FullCalendar folosește explicit adaptorul acestui fus. API-ul transmite
momente UTC și zile `YYYY-MM-DD`; prețurile sunt finale, în lei.

F0–F8 sunt livrate succesiv, cu tag-urile `faza-F0` … `faza-F8`; milestone-ul
Nota 1 (F0–F7) are tag-ul `nota-1`. Distribuția Docker a aplicațiilor apare în F9.
