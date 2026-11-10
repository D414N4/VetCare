# Decizii luate

## 2026-11-10 — F0 — Izolarea mediului

- Context: mediul are Node 24 și pnpm 12; brief-ul cere Node 22 și pnpm 10.
- Decizie: toolchain exclusiv local în `.tmp/toolchain`, cu cache npm în `.tmp/npm-cache`
  și store pnpm în `.pnpm-store`. Fișierele acestea sunt ignorate de git.
- Motiv: păstrarea versiunilor cerute fără instalări globale sau modificări în afara proiectului.

## 2026-11-10 — F0 — Persistența PostgreSQL

- Context: brief-ul menționează volumul numit `pgdata`; sarcina cere explicit un bind mount.
- Decizie: Compose are `name: vetcare` și bind mount `./.docker-data/postgres`.
- Motiv: instrucțiunea explicită a sarcinii păstrează toate datele bazei în proiect.

Bind mount-ul rădăcină apare ca deținut de `root` în acest mediu; `chown` nu îl schimbă.
`PGDATA=/var/lib/postgresql/data/pgdata` folosește un subdirector cu proprietar corect și
a fost verificat prin inițializare completă și healthcheck. Datele rămân sub bind mount.

## 2026-11-10 — F0 — Versiunile instrumentelor de test

- Context: tabelul din brief grupează Jest, ts-jest și supertest sub versiunea 30.x;
  registrul public oferă ts-jest 29.4.x (compatibil declarat cu Jest 30) și supertest 7.x.
- Decizie: Jest 30, ts-jest 29.4 și supertest 7, cu tipurile aferente.
- Motiv: versiunile majore 30 ale ultimelor două pachete nu există; se păstrează runner-ul cerut,
  folosind adaptorul compatibil și biblioteca HTTP reală, fără înlocuirea stack-ului.

## 2026-11-10 — F0 — Inițializarea temei

- Context: `ColorSchemeScript` randat în aplicația client React 19 produce un avertisment
  și nu execută scriptul.
- Decizie: Vite inserează componenta randată static în antetul HTML, înainte de aplicație.
- Motiv: păstrează componenta Mantine cerută, inițializează tema înainte de primul cadru
  și elimină erorile din consolă fără script duplicat.

## 2026-11-10 — F1 — Instantaneul zilnic al datelor sintetice

- Context: seed-ul cere simultan rezultate identice pentru două rulări în aceeași zi,
  statusuri raportate la momentul zilei și consultații deschise „azi”, inclusiv dacă se
  rulează înainte de deschiderea clinicii. Statusurile bazate pe ceasul real ar varia.
- Decizie: ziua este cea reală din `Europe/Bucharest`; instantaneul demonstrativ al zilei
  este fixat la 12:00. Doar generatorul de date sintetice folosește acest reper. API-ul
  folosește întotdeauna timpul real și nu relaxează regulile programărilor.
- Motiv: determinismul, rapoartele relative la zi și datele deschise necesare demonstrației.
  Abatere explicită față de statusurile intrazilnice raportate la ora reală din `SEED.md`.

## 2026-11-10 — F1 — Bugetul generatorului de programări

- Context: umplerea întregii zile cu pauzele scurte indicate ar genera mai mult de cele
  4–5 vizite/medic/zi și peste limita de 3.300 de programări din verificarea obligatorie.
- Decizie: generatorul folosește un buget de 4–5 vizite pe medic și zi, cu ocupare
  viitoare descrescătoare și fără a modifica ulterior datele pentru a trece verificările.
- Motiv: respectarea țintelor explicite, a programului clinicii și a intervalelor nesuprapuse.

## 2026-11-10 — F1 — Calcule monetare zecimale

- Context: revizia a demonstrat că un helper JavaScript nefolosit bazat pe
  `Math.round(value + Number.EPSILON)` pierde un ban pentru `0,5 × 20,15`.
- Decizie: eliminarea helper-ului inutil; calculele monetare ale consultațiilor și
  facturilor se fac în PostgreSQL `numeric`, iar `toNumber()` convertește doar rezultatul.
- Motiv: aritmetică zecimală exactă, fără dependențe suplimentare sau corecții aproximative
  ale virgulei mobile. Rotunjirea pe linie urmează expresia `numeric(12,2)` din `v_linii_venit`.
