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
