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

Status: **gata**

- [x] Migrări inline `InitialSchema` și `ReportViews`, identice cu schema de referință.
- [x] Cele 13 entități și modulele de domeniu înregistrate.
- [x] DataSource CLI, reset protejat în producție, migrare la pornire și seed exportabil.
- [x] Transformator zecimal, conversie SQL numerică, paginare/căutare și helperi de timp RO.
- [x] ValidationPipe în română și filtrul erorilor PostgreSQL.
- [x] Seed determinist complet cu liste și generatoare separate; verificări automate §9.
- [x] Teste pentru transformări, fus orar, filtre și regulile DB implementate.
- [x] `db:reset` pe bază goală, repetare deterministă și interogările de acceptanță.
- [x] Health și Swagger reale, frontend fără regresii; lint/typecheck/test/build.
- [x] Revizie independentă, remedieri, commit final și tag `faza-F1`.

### Gata când

- [x] `pnpm db:reset` reușește pe bază goală.
- [x] Toate interogările `SEED.md` §9 respectă pragurile exacte.
- [x] `SELECT * FROM v_rapeluri` întoarce rânduri.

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
- Verificare finală `pnpm lint && pnpm typecheck && pnpm test && pnpm build`: cod 0;
  **141 teste** trecute (API 138, shared 2, web 1).
- Două `pnpm db:reset` consecutive: 14 s/reset, 5,71 / 5,68 s pentru seed.
  Amprenta SQL a tuturor rândurilor celor 13 tabele este identică, inclusiv hash-urile
  bcrypt și momentele calendaristice.
- SQL-ul din `SEED.md` §9 rulat literal: proprietari 300, animale 435, programări 2.805,
  consultații 2.207, servicii prestate 3.221, prescripții 1.462, vaccinări 654, facturi 2.173.
- Azi: 18 programări și 6 consultații deschise; rapeluri în 30 zile: 74; restante: 39.
  Stoc critic/atenție: 3/3; facturi anulate 6, emise 41; totaluri inconsistente 0;
  `v_rapeluri`: 527 rânduri.
- CLI pe bază negoală și reset cu `NODE_ENV=production`: ambele refuzate, cod 1,
  cu mesajele explicite; datele rămân intacte.
- Revizie independentă: un helper monetar nefolosit și imprecis a fost eliminat;
  remedierea a fost confirmată, fără alte constatări F1. Calculele financiare se fac în SQL numeric.

Probleme rămase: niciuna în F1. Deciziile privind instantaneul zilnic și bugetul
generatorului sunt explicite în `DECIZII.md`.

## F2 — Autentificare, utilizatori, aplicația de bază

Status: **gata**

- [x] Tipuri API shared și validări DTO auth/utilizatori.
- [x] Login, me, schimbare parolă; JWT 8h și verificare utilizator activ per cerere.
- [x] Decoratori și guards globale: Public, Roles, CurrentUser; health public.
- [x] Administrare utilizatori cu normalizare email, bcrypt, asociere medic și autoprotecție.
- [x] Selector read-only de medici necesar administrării conturilor.
- [x] AuthProvider, sesiune/redirect 401, login și profil funcționale.
- [x] AppLayout, meniu/rute pe roluri și stări 403/404.
- [x] Componente și utilitare comune UI; M10 utilizatori complet.
- [x] Teste unitare BR-60–65, erori și roluri; cereri reale și browser pe cele trei roluri.
- [x] Reset/SQL seed §9; lint/typecheck/test/build.
- [x] Revizie independentă, remedieri, commit final și tag `faza-F2`.

### Gata când

- [x] Cele trei conturi demo intră și văd meniul rolului lor.
- [x] Rută interzisă: API 403 și pagina „Acces interzis” în UI.
- [x] Testele BR-61–BR-64 trec.

Verificări efectuate (2026-11-10):

- Faza și contractele auth/utilizatori/UI recitite după tag-ul F1.
- `pnpm lint && pnpm typecheck && pnpm test && pnpm build`: cod 0;
  **219 teste** trecute (API 160, web 57, shared 2).
- 38 cereri curl auth/utilizatori trecute: login normalizat, parole greșite, cont inactiv,
  JWT, 400/401/403/409, CRUD conturi, unicitate email, autoprotecție și reset parolă.
- Alte 8 cereri curl: creare cont medic cu asociere reală, schimbare rol și eliminarea
  asocierii, aplicarea imediată a rolului din DB și refuzul tokenului unui cont dezactivat.
- Browser integrat: cele trei conturi demo, meniurile conforme matricei UI §3.6,
  pagina „Acces interzis” pentru recepție și medic la administrarea conturilor.
- M10 în browser: creare, filtrare, editare și resetare parolă; autentificare cu parola
  resetată. Profil: schimbare parolă, răspuns 204 și mesaj de succes.
- 401 real: ștergere sesiune și revenire după login la `/profil?verificare=401`.
- Dezactivare reală a contului aflat în browser, apoi reload: sesiunea este eliminată
  la 403, iar `/login` rămâne accesibil. Este regresia identificată de revizia independentă;
  remedierea și cele 5 teste noi au fost confirmate de același reviewer.
- Zero erori JavaScript/avertismente pe fluxurile pozitive. 401/403 de test sunt
  vizibile ca erori HTTP așteptate. Temele dark/light funcționează; fără overflow la 375 px.
- Reset final: seed în 5,68 s, interogările literale `SEED.md` §9 și invariantele trec;
  toate fixture-urile API/UI sunt eliminate, conturile demo rămân cele originale.
- Jurnalul TypeORM păstrează error/warn fără a expune SQL, parametri sau hash-uri.

Probleme rămase: niciuna în F2.

## F3 — Nomenclatoare

Status: **gata**

- [x] Tipurile DTO shared pentru cele patru nomenclatoare.
- [x] Medici: listă, opțiuni, creare, editare, dezactivare/reactivare.
- [x] BR-05: refuzul dezactivării cu programări viitoare; contul asociat dezactivat tranzacțional.
- [x] Servicii: CRUD prin dezactivare, categorii, prețuri și durate validate.
- [x] Medicamente: catalog, filtre, selectoare active și starea exactă a stocului.
- [x] Intrare și ajustare stoc tranzacționale, aritmetică SQL numeric, motiv în log.
- [x] Specii: listă cu număr de animale, creare/editare/ștergere protejată BR-07.
- [x] M3, M4, M5 și M10 specii, cu acțiuni conform rolurilor și componentele F2.
- [x] Teste BR-04/05/06/07/50/51/52 și validări; cereri reale și browser.
- [x] Reset, SQL seed §9 și toate cele patru verificări.
- [x] Revizie independentă, remedieri, commit final și tag `faza-F3`.

### Gata când

- [x] Toate cele patru machete funcționează cap-coadă.
- [x] Validările, căutarea, filtrele, paginarea unde API-ul o prevede și dezactivarea sunt verificate.

Verificări efectuate (2026-11-10):

- Faza F3, schema, BR-04–07/50–52 și contractele API/UI recitite după închiderea F2.
- `pnpm lint && pnpm typecheck && pnpm test && pnpm build`: cod 0;
  **333 teste** trecute (API 239, web 92, shared 2).
- 115 cereri curl F3 trecute: DTO-uri exacte, normalizări, CRUD, roluri, validări
  400/403/409, selectoare active, BR-05/07 și contul asociat.
- Intrări concurente: zece cereri de 0,01 păstrează suma exactă; limita maximă
  refuzată fără modificare. Stările la 0,13/0,14/0,20/0,21 și pragul 0,045
  sunt identice cu view-ul SQL.
- Amprentele prețurilor copiate în servicii prestate și prescripții rămân identice
  după editarea prețurilor din catalog. Sortarea numerică a stocurilor este corectă.
- Revizie independentă: deadlock medic–cont identificat și reprodus determinist
  cu cereri reale (200 + 500). După ordonarea lock-urilor: 200 + 200, ambele
  înregistrări inactive; remedierea confirmată de reviewer și 10 teste noi.
- Cele 38 de cereri curl F2 sunt repetate după remedierea integrării conturilor: trecute.
- Browser: creare/editare/dezactivare medic și serviciu; creare/editare/ștergere
  specie, ștergere indisponibilă pentru specia cu animale.
- M5 în browser: creare cu formă și unitate libere, preț 20,15, stoc 2,5/minim 3;
  intrare 1,25 → 3,75/Atenție; ajustare cu motiv → 5/Suficient. Motivul apare în log.
- O unitate cu cifre (`testF3`) a expus o problemă a sufixului numeric; corectată
  în toate câmpurile de stoc, cu test și aceeași probă reală: 3 rămâne 3, nu 300.
- Cele trei roluri în M5: recepție doar intrare, medic fără operații de stoc,
  admin toate acțiunile. Toate cele patru pagini sunt fără overflow la 375 px,
  în ambele teme; zero erori JavaScript/avertismente pe fluxurile pozitive.
- Reset final încheiat, seed în 5,69 s; SQL-ul literal §9 și invariantele trec.
  Baza este din nou curată, fără fixture-urile F2/F3.

Probleme rămase: niciuna în F3.

## F4 — Proprietari și animale

Status: **gata**

- [x] DTO-uri shared proprietar, detaliu proprietar și animal.
- [x] Proprietari: CRUD, căutare inclusiv animale/telefon, filtre, sortare și opțiuni.
- [x] Animale: CRUD, referințe, microcip unic, date de naștere și filtre/opțiuni.
- [x] Tranzacții și ordine consecventă de lock proprietari → animal; BR-05 și ștergere protejată.
- [x] M1 listă/formular/detaliu, cu adăugarea și editarea animalelor proprietarului.
- [x] M2 listă/formular și antetul fișei pacientului, cu secțiuni F8 explicite.
- [x] Teste BR-01–06, validări și cazuri-limită; cereri reale și browser.
- [x] Reset, SQL seed §9 și lint/typecheck/test/build.
- [x] Revizie independentă, remedieri, commit final și tag `faza-F4`.

### Gata când

- [x] Adăugarea unui proprietar cu două animale și editarea funcționează cap-coadă.
- [x] Căutarea după telefon și microcip funcționează.
- [x] Dezactivarea reușește fără programări viitoare și este refuzată cu mesajul BR-05 când există.

Verificări efectuate (2026-11-10):

- Faza F4, BR-01–06, schema și contractele M1/M2 recitite după închiderea F3.
- `pnpm lint && pnpm typecheck && pnpm test && pnpm build`: cod 0;
  **489 teste** trecute (API 373 / 25 suite, web 114 / 17 fișiere, shared 2).
- 126 cereri curl: DTO-uri exacte, două animale/proprietar, normalizări, căutare
  fără diacritice și după telefon cu spații, sortare/paginare/numărători,
  opțiuni active, 400/403/409, microcip unic inclusiv pe inactive,
  date-only inclusiv schimbarea DST și data de azi din România.
- Două creări concurente cu același microcip: 201 + 409, un singur rând.
- Cursă deterministă a două transferuri: ambele așteaptă proprietarul vechi,
  fără blocarea prematură a celor noi; rezultat 200 + 409 explicit,
  fără deadlock sau asociere pierdută, apoi restaurare verificată.
- Browser: proprietar nou cu două animale, proprietar precompletat/blocat,
  dată de naștere selectată din calendar și vârstă live, editare proprietar și animal,
  căutare după telefon/microcip, dezactivare/reactivare fără cascadarea animalelor.
- Cele trei roluri verificate: medic doar citire; recepție și admin cu acțiuni.
  Cele patru pagini la 375 px în ambele teme: 8 verificări, overflow maxim 0 px;
  zero erori JavaScript și avertismente.
- Revizie independentă față de brief: fără probleme semnificative restante.
- Reset final: seed în 5,66 s; SQL-ul literal SEED §9 și invariantele trec.
  Baza este din nou curată.

Probleme rămase: niciuna în F4.

## F5 — Programări

Status: **gata**

- [x] DTO shared și API calendar/listă/detaliu/intervale libere.
- [x] Creare/editare și tranziții de status; validări în ordinea BR-14 → 11 → 10 → 12 → 13.
- [x] Lock-uri coerente cu dezactivările F3/F4 și protecție la cereri concurente.
- [x] FullCalendar 6.1 cu filtre, aspectul evenimentelor și vederi responsive.
- [x] Formular cu intervale reale, detaliu și confirmări; drag/resize cu revert.
- [x] Conectarea „Programare nouă” din M1/M2 la formularul comun.
- [x] Teste BR-10–16 și granițe/DST; curl și browser inclusiv erori UI.
- [x] Reset, SQL seed §9 și lint/typecheck/test/build.
- [x] Revizie independentă, remedieri, commit final și tag `faza-F5`.

### Gata când

- [x] Toate testele de programări cerute în §8.1 trec.
- [x] Suprapunerea și intervalele din afara programului sunt refuzate cu mesaje clare în UI.

Verificări efectuate: faza F5, §8.1, BR-10–16, schema și contractele M6 recitite
după închiderea F4. Browserul integrat folosește `Europe/Bucharest`.

Verificări efectuate (2026-11-10):

- `pnpm lint && pnpm typecheck && pnpm test && pnpm build`: cod 0;
  **654 teste** (API 464 / 27 suite, web 188 / 20 fișiere, shared 2).
- Cele 188 teste web trec separat și cu `TZ=UTC`, și cu `TZ=Asia/Tokyo`.
  Integrarea DateEnv verifică iarnă/vară, DST, allDay și indicatorul orei curente.
- `pnpm --filter api test:e2e`: 5 probe HTTP pe baza izolată trecute, inclusiv
  protecția împotriva resetării unei alte baze sau în producție.
- 86 cereri curl F5 și 8 cereri suplimentare pentru offseturile de vară/iarnă
  și lipsa intervalelor după închiderea clinicii.
- Trei curse reale controlate cu dezactivarea proprietarului/animalului/medicului:
  fiecare creează programarea cu 201 și refuză dezactivarea cu 409.
- Browser: creare, conflict concurent 409 cu mesajul exact și reîncărcarea sloturilor,
  alăturare permisă, drag confirmat, renunțare cu revert, conflict la mutare cu revert,
  resize la 75 minute păstrat la editare, editare doar motiv în trecut.
- Click în afara programului: mesajul exact BR-10, fără formular deschis.
- Selecție în vederea lunară: creare reală la 09:00 clinică, stocată la 07:00 UTC
  în noiembrie; anulare cu 200, ascundere implicită și afișare tăiată la activarea filtrului.
- Extindere proprie 30→45 permisă la aceeași oră; 90 minute în conflict nu sunt oferite.
- Istoricul medicului inactiv verificat în iulie; formular precompletat din M1 și M2.
- Medic: 21 programări proprii în răspunsul real, fără filtre de medici, creare,
  drag/resize sau acțiuni de editare/status în detaliu. Admin și recepție au acțiunile permise.
- La 375 px, calendarul pornește pe zi; calendar și formular în ambele teme,
  overflow 0 px. Tranzițiile 375↔1440 verificate fără erori React sau avertismente.
- Revizie independentă și follow-up: metadate istorice, slot propriu, istoric inactiv,
  fus și lifecycle responsive confirmate fără probleme restante.
  Specificitatea stilului anulării a fost corectată și verificată efectiv în browser.
- Reset final: seed în 6,02 s; SQL-ul literal SEED §9 și invariantele trec:
  300 proprietari, 435 animale, 2805 programări, 18 azi, 6 consultații deschise,
  stoc critic/atenție 3/3, totaluri de facturi inconsistente 0.
  Calendarul administratorului se încarcă după reset fără erori; fixture-urile au dispărut.

Probleme rămase: niciuna în F5.

## F6 — Consultații și vaccinări

Status: **gata** (tag `faza-F6`)

- [x] DTO shared și API listă/detaliu/creare consultații, din programare și de urgență.
- [x] Autorizare BR-23, blocarea consultației în toate mutațiile și închidere/redeschidere.
- [x] Servicii cu preț înghețat, cantitate și unicitate; prescripții cu stoc atomic și restituire.
- [x] Vaccinări în consultație și externe, rapeluri, metadate și reguli de ștergere.
- [x] Ecranul clinic M7, autosalvare la două secunde fără pierderea modificărilor și totaluri exacte.
- [x] Listele M7/M8, filtre URL, formulare comune și roluri; conectarea consultațiilor din calendar.
- [x] Teste BR-20–35, 0,5 × 20,15 = 10,08 și concurență reală pentru stoc și stări.
- [x] Fluxul real programare → consultație → linii → închidere, curl și browser, mobil/ambele teme.
- [x] Reset, SQL seed §9 și lint/typecheck/test/build/e2e.
- [x] Revizie independentă, remedieri, commit final și tag `faza-F6`.

### Gata când

- [x] Fluxul programare → consultație → linii → închidere funcționează.
- [x] Stocul scade și revine corect.
- [x] Testele BR-2x și BR-3x trec.

Verificări efectuate: faza F6, BR-20–35, §5.2–5.6 și §8.1–8.4 recitite;
schema consultațiilor/liniilor/vaccinărilor și contractele API §§12–13,
UI §§3–4 și M7/M8 recitite după închiderea F5.
Contractele shared canonice pentru consultație, liniile sale și vaccinare sunt definite;
lint, typecheck, cele 2 teste shared și build trec.

Integrare intermediară:

- Prima rulare `pnpm --filter api test:e2e`: 9 din 10 scenarii trec; BR-29
  descoperă separatorul zecimal englezesc în mesajul stocului insuficient.
  Fluxul clinic și rotunjirea a două jumătăți la 20,16 sunt verificate.
- Probele curl confirmă autorizarea, căutarea, DTO-urile, prețurile înghețate,
  ștergerea pe referințe inactive și imutabilitatea prescripției până la același
  defect de formatare. A fost identificată separat o limită financiară F6
  nejustificată de coloanele consultației.
- 22 cereri curl suplimentare confirmă rollback-ul ambelor restituiri care ar
  depăși stocul `numeric(10,2)`: linia și stocul rămân intacte.
- Cursa reală deschidere consultație versus mutare programare, cu inserția
  oprită prin lock PostgreSQL, întoarce 201/409 fără deadlock FK.
- Regresia HTTP separată pentru câmpuri obligatorii nule/lipsă trece.
  Regresia pentru programarea istorică pe referințe inactive trece;
  consultația se deschide la momentul curent, iar urgența nouă este refuzată.
  Suita completă extinsă la 13 scenarii trece 11; cele două eșecuri sunt
  exact formatul BR-29 și limita derivată nejustificată. Prettier și lint-ul
  separat al suitei trec.
- Revizia independentă backend a identificat două probleme suplimentare:
  ordinea incompatibilă a blocărilor la vaccinare clinică/externă și lipsa
  unui snapshot comun între liniile și totalurile citite de GET.
  Prima este reprodusă cu PostgreSQL real: două vaccinări concurente dau
  201/500; testul corect cere 201/201. A doua este reprodusă de reviewer
  prin executarea metodei reale cu dispariția unei linii între citiri.
  Probele de integrare includ acum ambele ordini clinică/externă și citiri
  concurente cu ștergerea liniilor; rerularea urmează remedierilor.
- Al paisprezecelea scenariu HTTP trece separat: o consultație istorică la
  00:30 RO, în ziua trecerii la ora de vară, produce data administrării
  corectă, se găsește prin filtrele de zi și restituie vaccinul la ștergere.
  Greutatea, temperatura și textele clinice se golesc explicit prin `null`.

Remedieri ulterioare (commit `1954d6f`): formatul românesc în mesajul BR-29,
eliminarea limitei financiare derivate (limita facturii se verifică în F7),
ordinea comună a blocărilor la vaccinări și snapshot REPEATABLE READ la GET.

Verificare finală F6:

- `pnpm db:reset` pe bază goală: OK; SEED §9 în intervale (300 proprietari,
  435 animale, 2834 programări, 2293 consultații, 669 vaccinări, 2260 facturi,
  stoc 3 critic / 3 atenție / 17 ok, verificarea de coerență 0).
- `pnpm lint && pnpm typecheck && pnpm test && pnpm build`: exit 0
  (API 554 teste, web 205, shared 2); `pnpm --filter api test:e2e`: 14/14.
- Cereri reale: `.tmp/F6-api-check.mjs` — 167 verificări (flux programare →
  consultație → servicii → prescripție eliberată → vaccinare → închidere →
  redeschidere, stocul scade și revine, 400/403/404/409 cu mesajele exacte);
  `.tmp/F6-lock-check.mjs` — 13 curse PostgreSQL reale fără deadlock
  (inclusiv mutarea programării înainte de deschidere: 200/403).
- Browser (admin, medic, recepție): autosalvare, avertisment temperatură,
  BR-34, prescripție, închidere cu rezumat, redeschidere, readonly pentru
  consultația altui medic, M8 clinic/extern; 375 px și ambele teme fără
  overflow; zero erori de consolă.
- Revizie independentă: o problemă (cantitatea serviciului salvată la fiecare
  tastă) — remediată: salvare la Enter/ieșirea din câmp, verificată în
  browser (un singur PATCH cu valoarea finală) și cu test BR-27.

Probleme rămase: niciuna în F6.

## F7 — Facturi / Nota 1

Status: **gata** (tag-uri `faza-F7` și `nota-1`)

- [x] Contracte shared `FacturaListItemDto`, `FacturaDto`, `LinieFacturaDto`, `FacturiPageDto`.
- [x] API facturi: listă cu filtre și sumar, „De emis”, detaliu, emitere, încasare, anulare (BR-40–44).
- [x] PDF-ul facturii cu pdfmake, mențiunea „document intern, fără valoare fiscală” (BR-45, RAPOARTE §8.2).
- [x] Teste unitare BR-40–45 și scenariu e2e HTTP emitere → încasare → PDF → anulare → refacturare.
- [x] M9: lista cu KPI-uri, filtre URL și tab-ul „De emis”, detaliul, încasarea, anularea cu motiv, PDF.
- [x] Emiterea și vizualizarea facturii din consultație (M7); „Facturi recente” la proprietar.
- [x] Tabloul de bord (RAPOARTE §7, API + ecran pe roluri), necesar pentru pasul 1 din §9.3.
- [x] Reset, SQL seed §9, lint/typecheck/test/build/e2e.
- [x] Cereri reale pentru facturi (400/401/403/404/409, cursa de emitere dublă) și scenariul §9.3 pașii 1–7.
- [x] Browser: M1–M10 și tabloul de bord pe roluri, 375 px, temă întunecată, zero erori de consolă.
- [x] Revizie independentă, remedieri, commit final, tag-urile `faza-F7` și `nota-1`.

### Gata când

- [x] Toate machetele M1–M10 funcționează cap-coadă.
- [x] Scenariul 9.3 (pașii 1–7) merge fără erori.

Verificare finală F7:

- `pnpm db:reset` pe bază goală: OK; SEED §9 în intervale (300 proprietari,
  435 animale, 2834 programări, 2293 consultații, 3367 servicii prestate,
  1525 prescripții, 669 vaccinări, 2260 facturi: 55 emise / 2199 plătite /
  6 anulate; stoc 3 critic / 3 atenție / 17 ok; verificarea de coerență 0).
- `pnpm lint && pnpm typecheck && pnpm test && pnpm build`: exit 0
  (API 573 teste, web 224, shared 2); `pnpm --filter api test:e2e`: 16/16.
- `.tmp/F7-api-check.mjs` — 49 cereri reale: listă pe cele trei roluri cu
  `sumar`, filtre `status` repetat / `metodaPlata` / sortare / căutare după
  număr; 400 „Datele trimise nu sunt valide.” pe query și corp invalide,
  400 „Identificator invalid.”, 401, 403 „Nu aveți acces la această resursă.”
  (medic la emitere/încasare/„De emis”, recepție la anulare), 404 „Factura nu
  a fost găsită.” / „Consultația nu a fost găsită.”, 409 BR-40 pe consultație
  deschisă și facturată; două emiteri concurente → 201/409; total = Σ linii
  (BR-41), număr `VC-AAAA-NNNNNN` (BR-42); redeschiderea refuzată cu factură
  activă; `emisa → platita` cu card, apoi 409 „Tranziție de status nepermisă.”;
  PDF `application/pdf`, `attachment; filename="Factura-VC-2026-002264.pdf"`;
  anulare cu motiv „abc” → 400, valid → 200, apoi 409; refacturare cu număr
  nou (BR-44); anulare directă `emisa → anulata`.
- `.tmp/F7-scenario.mjs` — scenariul §9.3 pașii 1–7, rulat pe baza proaspăt
  resetată (după rulare baza a fost resetată din nou):
  1. tabloul de bord al recepției: 17 programări azi (2 rămase), 25 rapeluri
     în 7 zile, 55 facturi neplătite;
  2. proprietar #301 Marin Ioana (0722123456), pisica #436 Tigrișor,
     microcip 642093100000777;
  3. programare #2835 azi la 10:00 cu dr. Popescu Ana (primul din 23 de
     intervale libere); suprapunerea → 409 „Medicul are deja o programare în
     intervalul ales.”;
  4. consultația #2294 din programare: 4.2 kg, 38.5 °C, diagnostic, servicii
     Consultație generală + Vaccinare, Purevax RCPCh cu rapel 2027-11-11,
     Meloxicam 0,5 ml eliberat; închisă; total 230.9 lei;
  5. factura VC-2026-002261, 230.9 lei = totalul consultației (3 linii),
     încasată cu card; PDF `Factura-VC-2026-002261.pdf` (29493 B);
  6. stoc Purevax RCPCh 24 → 23 doze, Meloxicam 350 → 349.5 ml;
  7. prescripție de 1000 ml → 409 „Stoc insuficient pentru Meloxicam
     1,5 mg/ml: disponibil 349,5 ml.”, stocul nu se modifică.
- Browser: recepție (listă, „De emis”, emitere, încasare card, PDF), admin
  (anulare cu validarea motivului, consultația revine la „Redeschide”),
  medic (doar citire și PDF); tabloul de bord pe cele trei roluri (KPI-uri,
  programările de azi cu drawer-ul programării, consultații deschise, grafic
  6 luni pentru admin); toate cele 18 rute M1–M10 fără erori de consolă și
  fără răspunsuri 5xx; 375 px fără overflow.

Revizie independentă (subagent): o problemă medie. După anulare,
redeschidere, modificarea consultației și refacturare, factura anulată afișa
liniile actuale ale consultației, care nu mai corespundeau totalului ei
înghețat. Remediere (988dfb3): factura anulată cu linii nepotrivite se
întoarce fără linii; M9 și PDF-ul afișează mesajul
`LINII_FACTURA_INDISPONIBILE`; teste unitare, e2e și Vitest BR-44.

Probleme rămase: rapoartele R1–R6 (linkurile KPI din tabloul de bord) sunt
pagini „În lucru” până la F8.

## F8 — Rapoarte R1–R6

Status: **gata** (tag `faza-F8`)

- [x] Contracte shared pentru R1–R6 (`FisaPacientDto`, `RapeluriDto`, `IncasariDto`, `OcupareDto`, `StocRaportDto`, `SpeciiRaportDto`).
- [x] SQL-ul din `docs/RAPOARTE.md` în `rapoarte/sql/*.sql.ts` (câte un fișier per raport, inclusiv tabloul de bord).
- [x] Perioade: valori implicite per raport, 400 „Data de sfârșit trebuie să fie după data de început.” / „Perioada maximă este de un an.”.
- [x] API R1–R6 cu rolurile din BRIEF §6 și PDF-ul fișei pacientului (RAPOARTE §8.1).
- [x] Teste unitare (perioade, sumare, mapare, PDF) și e2e (roluri, încasarea apare în R3, Σ luni = total).
- [x] R1 în `/animale/:id`: antet, KPI-uri, tab-urile istoric / vaccinări / greutate / programări, export PDF.
- [x] R2–R6: filtre în URL, KPI-uri, grafice Recharts, tabele, export CSV, stări de încărcare / gol / eroare.
- [x] Reset, SQL seed §9, lint/typecheck/test/build/e2e.
- [x] Cereri reale: fiecare raport comparat cu interogările din RAPOARTE.md pe seed; 400/401/403/404.
- [x] Browser: R1–R6 pe roluri, 375 px, temă întunecată, zero erori de consolă; CSV și PDF descărcate.
- [x] Revizie independentă, remedieri, commit final, tag `faza-F8`.

### Gata când

- [x] Fiecare raport afișează date corecte pe seed (verificate cu interogările din `docs/RAPOARTE.md`), cu filtre, grafice și export.

Verificare finală F8:

- `pnpm db:reset` pe bază goală: OK; SEED §9 în intervale (300 proprietari,
  435 animale, 2834 programări, 2293 consultații, 3367 servicii prestate,
  1525 prescripții, 669 vaccinări, 2260 facturi: 55 emise / 2199 plătite /
  6 anulate; stoc 3 critic / 3 atenție / 17 ok; verificarea de coerență 0).
- `pnpm lint && pnpm typecheck && pnpm test && pnpm build`: exit 0
  (API 624 teste, web 295, shared 2); `pnpm --filter api test:e2e`: 17/17.
  Testele web trec și cu `TZ` = Europe/Bucharest, America/New_York,
  America/Los_Angeles, Australia/Sydney, Asia/Tokyo, UTC și
  Pacific/Kiritimati (295/295 în fiecare).
- `.tmp/F8-sql-compare.mjs` — interogările din RAPOARTE.md, extrase textual
  din document și rulate în psql cu aceiași parametri, comparate câmp cu
  câmp cu răspunsurile API: 226 de comparații, 0 diferențe. Acoperă R1 pe
  32 de animale (consultații, vaccinări cu starea rapelului, greutate,
  programări viitoare, sumar), R2 în 5 variante de filtre (implicit 119
  rapeluri, 7 zile fără restanțe 25, 365 de zile 540, specie, vaccin), R3
  pe 4 perioade cu perioada anterioară și variația (implicit 459.377,10 lei
  din 1.900 de facturi; Σ luni = total), R4 în 4 variante (luna curentă,
  trei luni, filtrul de medici, o perioadă viitoare; zilele lucrătoare), R5
  în 5 variante (perioade, stare, tip; sumarul din toate rândurile: 3 critic
  / 3 atenție / 17 ok) și R6 pe 2 perioade (2.293 de consultații pe 7
  specii, top 5 servicii per specie).
- `.tmp/F8-curl.sh` și `.tmp/F8-final-curl.sh` — cereri reale: cele șase
  rapoarte și PDF-ul fișei → 200 pentru admin; recepția → 403 „Nu aveți
  acces la această resursă.” la încasări, ocupare și specii, 200 la
  rapeluri, stoc și fișă; medicul → 403 la încasări și ocupare; 400 „Data
  de sfârșit trebuie să fie după data de început.”; 400 „Perioada maximă
  este de un an.” peste 366 de zile (366 de zile → 200); 400 „Datele
  trimise nu sunt valide.” cu `errors` pe câmp (`zile` 0 / 366 / abc,
  `includeRestante`, `specieId`, `stareStoc`, `esteVaccin`, `medicId`, dată
  inexistentă); 404 „Animalul nu a fost găsit.”; 400 „Identificator
  invalid.” pentru abc, 0, -5, 2147483648 și 99999999999 (2147483647 →
  404); 401 fără token; PDF `application/pdf`,
  `attachment; filename="Fisa-Rudy-2026-11-11.pdf"`.
- Scenariul §9.3 pașii 1–7 (`.tmp/F7-scenario.mjs`), rerulat pe baza
  resetată, dă aceleași rezultate ca la F7: programarea #2835, consultația
  #2294, factura VC-2026-002261 de 230,90 lei încasată cu card, stocul
  Purevax 24 → 23 și Meloxicam 350 → 349,5, apoi 409 „Stoc insuficient
  pentru Meloxicam 1,5 mg/ml: disponibil 349,5 ml.”. Rapoartele reflectă
  scenariul (`.tmp/F8-snapshot.mjs`): R1 pentru #436 Tigrișor (4,2 kg,
  Purevax cu rapel 2027-11-11 „valabil”, Meloxicam 0,5 ml eliberat), R2 pe
  365 de zile 540 → 541, R3 459.377,10 → 459.608,00 lei și 1.900 → 1.901
  facturi (consultații +150, vaccinări +80, medicamente +0,90), R4 Popescu
  Ana +1 programare efectuată și +30 de minute, R5 Meloxicam 349,5 ml
  (consum +0,5) și Purevax 23 de doze (consum +1), R6 2.293 → 2.294
  consultații (Pisică +1). Apoi baza a fost resetată din nou.
- Browser: admin vede R1–R6 cu toate acțiunile; recepția vede în meniu doar
  R2 și R5 (R3, R4, R6 → „Acces interzis”), cu „Programează” în R2 și
  „Intrare în stoc” în R5; medicul vede R2, R5 și R6, fără acțiunile
  recepției, iar în R1 are consultația de urgență și PDF-ul. Filtrele și
  presetările stau în URL; 375 px fără overflow; temă întunecată; zero
  erori de consolă. Exporturi descărcate: 8 CSV
  (rânduri cu antet: `rapeluri` 120, `incasari_luni` 7, `incasari_medici`
  6, `incasari_categorii` 10, `ocupare_medici` 5, `necesar_comanda` 7,
  `stoc_consum` 24, `statistici_specii` 8; BOM, `;`) și PDF-ul fișei. După
  remedierea fusului orar s-au reverificat „Luna trecută” din R3
  (`de=2026-10-01&pana=2026-10-31`), perioadele implicite (30 de zile în
  `/consultatii`, `/vaccinari`, `/facturi` și R5, luna curentă în R4, 12
  luni în R6), calendarul programărilor și vârsta din R1, fără erori.

Revizie independentă (subagenți pentru API și web) și verificări
suplimentare:

- API: identificatorii `/:id` în afara `integer` dădeau 500 → acum 400
  „Identificator invalid.” (`2dd7f18`); acordul numeralelor în PDF-ul
  fișei, de exemplu „20 de zile” (`8ddd07a`).
- Web: un interval abandonat la jumătate reseta perioada aplicată; durata
  prescripțiilor nu avea acordul numeralului — remediate în `b22ab4d`.
  Anteturile CSV cu unități, paleta graficelor și presetările R3–R6 sunt
  documentate în DECIZII.md.
- Fus orar: testele web pentru R1–R6, rulate cu `TZ=America/New_York`,
  au picat la perioadele rapide din R3 și R4 („Luna trecută” se termina
  pe 1 noiembrie), din cauza aritmeticii dayjs pe obiecte `tz`. Remediat
  în `926706d` (`calendarDay`, folosit și pentru vârstă, rapelul implicit,
  perioadele implicite și calendar), cu teste care schimbă fusul
  procesului.
- Comparația cu SQL-ul din RAPOARTE.md: departajarea `urmatorulRapel` la
  aceeași dată nu era documentată — acum e în DECIZII.md (id mai mic) și
  are test unitar (`01bbfbd`).

Probleme rămase:

- La 1280 px tabelele R2 și R5 se derulează orizontal; coloana „Acțiuni”
  rămâne fixată la dreapta.
- În afara mediului documentat (browserul clinicii în `Europe/Bucharest`):
  în câteva fusuri din emisfera sudică, o dată fără oră se afișează cu o zi
  mai devreme în duminica în care se schimbă ora locală (DECIZII.md).

## Actualizare: Node.js 24 și pnpm 12

Status: **gata** (după `faza-F8`, la cererea utilizatorului)

- [x] BRIEF.md §2/§3, `package.json` (`packageManager`, `engines`,
      `@types/node`), `.nvmrc`, README.
- [x] Setările pnpm mutate din `.npmrc` și `package.json#pnpm` în
      `pnpm-workspace.yaml` (DECIZII.md, „Node.js 24 și pnpm 12”).
- [x] Lockfile regenerat cu pnpm 12.18.0; `pnpm install --frozen-lockfile`
      trece fără avertismente.

Verificare (Node 24.22.2, pnpm 12.18.0):

- `pnpm lint && pnpm typecheck && pnpm test && pnpm build`: exit 0
  (API 624 teste, web 295, shared 2); `pnpm --filter api test:e2e`: 17/17.
- `pnpm db:reset`: OK; SEED §9 cu aceleași valori ca la F8 (300 / 435 /
  2834 / 2293 / 3367 / 1525 / 669 / 2260; stoc 3 / 3 / 17; facturi 55 /
  2199 / 6; coerență 0).
- `pnpm dev`: `/api/health` → `{"status":"ok","db":"ok"}`; R3 implicit
  459.377,10 lei din 1.900 de facturi, ca înainte; PDF-ul fișei → 200
  `application/pdf`; în browser `/`, `/programari`, `/animale/1`, R3 și R6
  se încarcă fără erori de consolă.

## F9 — Tablou de bord, finisare, testare, Docker

Status: **gata** (2026-12-07)

Pornire: auditul din 2026-12-07 (F0–F8 complete, F9 parțială). Tabloul de
bord pe roluri (adus în F7), testele e2e din §8.2 și testele frontend din
§8.3 existau deja.

### 1. Distribuția Docker

- [x] `apps/api/Dockerfile` multi-stage (`turbo prune api --docker`, `pnpm install --frozen-lockfile`, `turbo run build --filter=api`); imaginea finală: `dist/`, `node_modules` de producție, `package.json`; Node 24.22.2 și pnpm 12.18.0 fixate exact.
- [x] `apps/web/Dockerfile` multi-stage, imagine finală nginx.
- [x] `docker/nginx.conf`: `try_files $uri /index.html`, proxy `/api/` → `http://api:3000/api/`, antetele `Host` / `X-Forwarded-*`, limite pentru PDF-uri.
- [x] Serviciile `api` (migrări, `SEED_ON_START` doar pe baza goală, healthcheck `/api/health`) și `web` (8080, după `api` sănătos) în `docker-compose.yml`.
- [x] `.dockerignore` pentru fiecare aplicație; variabile cu valori implicite sigure.
- [x] Test pe copie curată (`.tmp/clean-clone`, proiectul `vetcare-clean`): containere `healthy`, aplicația servită de nginx la http://localhost:8080, login pe toate rolurile, liste și rapoarte cu seed, PDF prin nginx; curățare.

### 2. Teste de acceptanță prin browser (Playwright)

- [x] Pachet `apps/e2e-ui` cu Playwright, `pnpm test:ui` (Docker sau dev, prin `UI_BASE_URL`).
- [x] Scenariul §9.3 pașii 1–9 prin interfață (cu scurtcircuitul documentat pentru pasul 3 în afara programului).
- [x] Test de fum pe toate rutele din UI.md §3.6, pentru fiecare rol: încărcare, fără erori de consolă, fără 5xx, „Acces interzis” pe rutele interzise.

### 3. Revizia UI (UI.md §7, fiecare pagină)

- [x] Schelet, stare goală, eroare cu „Reîncearcă”.
- [x] Butoane de scriere pe roluri; validări, notificări, `loading`, confirmări.
- [x] Filtre și paginare în URL.
- [x] Temele luminoasă și întunecată; 375 / 768 / 1280 px, fără derulare orizontală a paginii la 768 și 1280 px (automatizat).
- [x] Tabelul pagină × criteriu completat mai jos.

### 4. Probleme cunoscute

- [x] Avertismentul Swagger „Duplicate DTO detected: UpdateServiciuDto” eliminat (`UpdateServiciuPrestatDto`); API-ul pornește cu 0 avertismente (dev și Docker).
- [x] R2 și R5 fără derulare orizontală la 1280 px (și la 768 px), verificat automat în testul de rute.
- [x] Marcajele de fază eliminate din `navigation.ts` (nu aveau rol funcțional).
- [x] Tag-ul `faza-F8` e anterior migrării la Node 24 / pnpm 12 și **nu a fost mutat**. Verificările F0–F8 de mai jos au fost refăcute după migrare, pe Node 24.22.2 / pnpm 12.18.0, și sunt cele valabile.
- [x] Comparația SQL a rapoartelor cu RAPOARTE.md refăcută pe codul și baza curente (`node .tmp/F8-sql-compare.mjs`, 2026-12-07 20:24): **226 de comparații, 0 diferențe**.

### 5. Capturi de ecran

- [x] `docs/capturi/` (1440×900, `deviceScaleFactor: 2`, temă luminoasă): 32 de imagini, cu `docs/capturi/README.md`. Se regenerează cu `pnpm --filter e2e-ui capturi`, după scenariu.

### 6. Finalizare

- [x] README complet.
- [x] Verificarea finală: porți, `pnpm test:e2e`, `pnpm test:ui`, `pnpm db:reset` + SEED §9, Docker pe copie curată, API fără avertismente.
- [x] Criteriile „Gata când” F0–F9 rebifate pe baza verificărilor finale (tabelul de mai jos).
- [x] Commit final, tag-urile `faza-F9` și `v1.0`.

### Verificarea finală (2026-12-07, Node 24.22.2, pnpm 12.18.0)

| Verificare                                                                                                               | Rezultat                                                                                                                                                                                                                                                         |
| ------------------------------------------------------------------------------------------------------------------------ | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `pnpm lint --force && pnpm typecheck --force && pnpm test --force && pnpm build --force` (20:04–20:05, fără cache turbo) | exit 0; API 624/624, web 296/296 (26 de fișiere), shared 2/2                                                                                                                                                                                                     |
| `pnpm test:e2e` (20:05)                                                                                                  | 17/17                                                                                                                                                                                                                                                            |
| `pnpm db:reset` + SEED §9 (20:06)                                                                                        | 300 / 435 / 2.822 / 2.230 / 3.236 / 1.483 / 652 / 2.204; programări azi 17; rapeluri 30 zile 74, restante 43; stoc critic 3, atenție 3, ok 17; facturi anulate 6, emise 46, plătite 2.152; totaluri inconsistente 0; consultații deschise 7 — toate în intervale |
| `pnpm test:ui` (20:06–20:15, după `db:reset`)                                                                            | **161/161** (scenariu 8, rute 66, revizie 87 = 72 stări/roluri + 15 formulare)                                                                                                                                                                                   |
| Pornirea API-ului din `dist/`                                                                                            | „Nest application successfully started”, 0 linii WARN / „Duplicate DTO”                                                                                                                                                                                          |
| Comparația SQL R1–R6                                                                                                     | 226 / 0 diferențe                                                                                                                                                                                                                                                |
| F4 prin API (20:23)                                                                                                      | proprietar cu două animale, editare, căutare după telefon (1 rezultat, 2 animale), dezactivare refuzată cu 409 „Există programări viitoare. Anulați-le înainte de dezactivare.” (BR-05), apoi reușită după anularea programării                                  |
| F5 prin API (20:23)                                                                                                      | miercuri 17:30 și sâmbătă 10:00 (ora României) → 400 „Programarea trebuie să fie de luni până vineri, între 09:00 și 17:00.”                                                                                                                                     |

**Docker pe copie curată** (`git clone . ./.tmp/clean-clone`, commit `f2540db`,
`docker compose -p vetcare-clean up --build -d`, porturi 5433 / 3001 / 8081 și
`DB_DATA_DIR=./.docker-data/clean`, ca proiectul de dezvoltare să rămână neatins):

- `db`, `api`, `web` → `healthy` în ~47 s; migrări + seed (`SEED_ON_START=true`) la prima pornire, cu lista conturilor demo în log.
- `GET /` → 200 `text/html`; adresa adâncă `/programari` → 200 (`try_files`); `/api/health` → `{"status":"ok","db":"ok"}`.
- Login admin / recepție / medic prin nginx → 200, `/api/auth/me` cu rolul corect; liste cu seed (proprietari activi 292, animale 423, facturi 2.204, medicamente 23, consultații 2.230, programări azi 17); R2–R6 și tabloul de bord → 200; medicul pe R3 → 403 „Nu aveți acces la această resursă.”
- PDF-ul facturii prin nginx: 200 `application/pdf`, `Content-Disposition: attachment; filename="Factura-VC-2026-002204.pdf"`, 29 KB, începe cu `%PDF-`; fișa pacientului PDF: 200, 28 KB.
- Playwright pe deployment-ul Docker: rute **66/66**, scenariul §9.3 **8/8** (20:20, varianta scurtcircuit).
- Repornirea `api` cu `SEED_ON_START=true`: seed-ul **nu** a rulat din nou (datele scenariului au rămas, 301 proprietari); 0 avertismente.
- Reconstruire completă cu `docker compose build --no-cache` (după `down -v` și ștergerea datelor): `pnpm install --frozen-lockfile` și `turbo run build` rulate efectiv (2/2 sarcini pe aplicație); stiva din nou `healthy`, login pe 3 roluri și PDF → 200. Imagini: api 417 MB, web 79 MB.
- A doua copie curată, cu web-ul pe portul implicit **8080** (20:26–20:33): stiva `healthy`, `http://localhost:8080` → 200, adresa adâncă `/facturi` → 200, login pe 3 roluri → 200, 2.204 facturi, R3 → 200, PDF-ul facturii → 200 `application/pdf` prin nginx; Playwright scenariu + rute **74/74**. Prima rulare a dat un eșec în pasul 3: ajutorul `pickDate` din test verifica ziua înainte ca selectorul de dată să se deschidă și trecea în luna următoare. Am corectat testul (așteaptă calendarul; același ajutor din `screenshots.spec.ts`), am recreat stiva și am rulat din nou.
- Curățare: `docker compose -p vetcare-clean down -v`, directorul de date șters, imaginile `vetcare-clean-*` șterse, `./.tmp/clean-clone` șters. Proiectul `vetcare` (baza de dezvoltare) a rămas neatins.

### Scenariul §9.3 (Playwright, `tests/scenario.spec.ts`)

| Rulare                                                 | Ora (Europe/Bucharest)  | Variantă                                                                    | Rezultat             |
| ------------------------------------------------------ | ----------------------- | --------------------------------------------------------------------------- | -------------------- |
| dev :5173, `bash .tmp/run-scenario.sh`                 | luni 2026-12-07, 20:05  | scurtcircuit în afara programului                                           | 8/8                  |
| dev :5173, în `pnpm test:ui`                           | luni 2026-12-07, 20:06  | scurtcircuit în afara programului                                           | 8/8                  |
| Docker :8081 (copie curată)                            | luni 2026-12-07, 20:20  | scurtcircuit în afara programului                                           | 8/8                  |
| Docker :8080 (copie curată, port implicit)             | luni 2026-12-07, 20:29  | scurtcircuit în afara programului                                           | 8/8                  |
| dev :5173, după corectura `pickDate`                   | luni 2026-12-07, 20:33  | scurtcircuit în afara programului                                           | 8/8                  |
| rularea anterioară (commit `0fd637a`)                  | luni 2026-12-07, ~19:25 | scurtcircuit în afara programului                                           | 8/8                  |
| dev :5173, `bash .tmp/run-scenario.sh`                 | marți 2026-12-08, 09:44 | **azi, prin interfață** (programare creată în UI la 09:44:23, pentru 09:45) | 8/8                  |
| Docker :8080 (copie curată, commit `942ba07`)          | marți 2026-12-08, 09:45 | **azi, prin interfață** (creată la 09:45:35, pentru 10:00)                  | 8/8                  |
| dev :5173, în `pnpm test:ui` complet (după `db:reset`) | marți 2026-12-08, 09:46 | **azi, prin interfață** (creată la 09:46:22, pentru 10:00)                  | 8/8 (suita: 161/161) |

Ambele variante au rulat. Pe 2026-12-07, după ora 17:00, s-a folosit
scurtcircuitul (programare inserată în bază pentru azi, la o oră trecută;
refuzul suprapunerii verificat pe ziua lucrătoare următoare). Pe 2026-12-08,
în program, scenariul a rulat **fără scurtcircuit**: pasul 3 a creat prin
interfață programarea la primul interval liber de azi (din
`GET /programari/intervale-libere`), iar refuzul suprapunerii (409 în UI) s-a
verificat tot pe ziua de azi. Varianta a fost confirmată în bază (`creat_la`
al programării lui Tigrișor = momentul rulării, `data_ora` = primul interval
liber de după ora curentă), în dev și pe Docker.

### Revizia UI — pagină × criteriu

Legendă: ✅ verificat azi; ○ implementat și verificat în faza paginii, fără verificare automată azi; — nu se aplică paginii. Surse: **rute** =
`routes.spec.ts` (3 roluri × 3 lățimi, consolă, 5xx, derulare orizontală);
**rev** = `review.spec.ts` (schelet, eroare 500 cu „Reîncearcă”, stare goală,
filtre în URL, butoane pe roluri); **form** = `forms.spec.ts`; **scen** =
scenariul §9.3; **capturi** = `docs/capturi/` (temă luminoasă, revăzute vizual);
**dark** = foaia de contact în tema întunecată la 1280 px (toate cele 22 de
pagini autentificate, revăzută vizual).

| Pagină                          | Încărcare, consolă, 5xx (rute) | Schelet + eroare „Reîncearcă” (rev) | Stare goală + filtre în URL (rev)   | Butoane pe roluri (rev, rute)                               | Validare, notificări, `loading`                                                  | Confirmări distructive  | Temă luminoasă          | Temă întunecată | 375 px | 768 px | 1280 px |
| ------------------------------- | ------------------------------ | ----------------------------------- | ----------------------------------- | ----------------------------------------------------------- | -------------------------------------------------------------------------------- | ----------------------- | ----------------------- | --------------- | ------ | ------ | ------- |
| `/login`                        | ✅ (fiecare autentificare)     | —                                   | —                                   | —                                                           | ✅ (API 401 „Email sau parolă incorecte.”, azi; afișarea în UI verificată în F2) | —                       | ✅ capturi              | —               | ✅     | ✅     | ✅      |
| `/` Tablou de bord              | ✅                             | ✅                                  | —                                   | ✅                                                          | —                                                                                | —                       | ✅ capturi ×3 roluri    | ✅              | ✅     | ✅     | ✅      |
| `/programari` M6                | ✅                             | ✅                                  | — (calendar)                        | ✅                                                          | ✅ form, scen (409 suprapunere)                                                  | ○ (anulare, F5)         | ✅ capturi              | ✅              | ✅     | ✅     | ✅      |
| `/consultatii` M7 listă         | ✅                             | ✅                                  | ✅                                  | ✅                                                          | ✅ form                                                                          | —                       | ✅ capturi              | ✅              | ✅     | ✅     | ✅      |
| `/consultatii/:id` M7           | ✅                             | ✅                                  | —                                   | ✅ (scen: medicul completează; ○ recepția doar citește, F6) | ✅ scen (linii, închidere)                                                       | ✅ scen (redeschidere)  | ✅ capturi              | ✅              | ✅     | ✅     | ✅      |
| `/proprietari` M1               | ✅                             | ✅                                  | ✅                                  | ✅                                                          | ✅ form (400 API pe câmp + notificare + `loading`)                               | —                       | ✅ capturi (+ formular) | ✅              | ✅     | ✅     | ✅      |
| `/proprietari/:id` M1           | ✅                             | ✅                                  | —                                   | ✅                                                          | ✅ scen                                                                          | ✅ form (dezactivare)   | ✅ capturi              | ✅              | ✅     | ✅     | ✅      |
| `/animale` M2                   | ✅                             | ✅                                  | ✅                                  | ✅                                                          | ✅ form                                                                          | —                       | ✅ capturi (+ formular) | ✅              | ✅     | ✅     | ✅      |
| `/animale/:id` R1               | ✅                             | ✅                                  | —                                   | ✅                                                          | —                                                                                | —                       | ✅ capturi (+ PDF)      | ✅              | ✅     | ✅     | ✅      |
| `/vaccinari` M8                 | ✅                             | ✅                                  | ✅                                  | ✅                                                          | ✅ form                                                                          | —                       | ✅ capturi              | ✅              | ✅     | ✅     | ✅      |
| `/facturi` M9                   | ✅                             | ✅                                  | ✅                                  | ✅                                                          | ✅ scen (emitere, plată)                                                         | —                       | ✅ capturi              | ✅              | ✅     | ✅     | ✅      |
| `/facturi/:id` M9               | ✅                             | ✅                                  | —                                   | ✅                                                          | ✅ form (motiv obligatoriu)                                                      | ✅ form, scen (anulare) | ✅ capturi (+ PDF)      | ✅              | ✅     | ✅     | ✅      |
| `/medici` M3                    | ✅                             | ✅                                  | ✅                                  | ✅                                                          | ✅ form                                                                          | —                       | ✅ capturi              | ✅              | ✅     | ✅     | ✅      |
| `/servicii` M4                  | ✅                             | ✅                                  | ✅                                  | ✅                                                          | ✅ form                                                                          | —                       | ✅ capturi              | ✅              | ✅     | ✅     | ✅      |
| `/medicamente` M5               | ✅                             | ✅                                  | ✅                                  | ✅                                                          | ✅ form                                                                          | —                       | ✅ capturi (+ formular) | ✅              | ✅     | ✅     | ✅      |
| `/rapoarte/rapeluri` R2         | ✅                             | ✅                                  | ✅                                  | ✅                                                          | —                                                                                | —                       | ✅ capturi              | ✅              | ✅     | ✅     | ✅      |
| `/rapoarte/incasari` R3         | ✅                             | ✅                                  | ✅                                  | ✅ (doar admin)                                             | —                                                                                | —                       | ✅ capturi              | ✅              | ✅     | ✅     | ✅      |
| `/rapoarte/ocupare` R4          | ✅                             | ✅                                  | — (fără combinație de filtre goală) | ✅ (doar admin)                                             | —                                                                                | —                       | ✅ capturi              | ✅              | ✅     | ✅     | ✅      |
| `/rapoarte/stoc` R5             | ✅                             | ✅                                  | ○ (F8)                              | ✅                                                          | —                                                                                | —                       | ✅ capturi              | ✅              | ✅     | ✅     | ✅      |
| `/rapoarte/specii` R6           | ✅                             | ✅                                  | ✅                                  | ✅ (admin, medic)                                           | —                                                                                | —                       | ✅ capturi              | ✅              | ✅     | ✅     | ✅      |
| `/administrare/utilizatori` M10 | ✅                             | ✅                                  | ✅                                  | ✅ (doar admin)                                             | ✅ form                                                                          | —                       | ✅ capturi              | ✅              | ✅     | ✅     | ✅      |
| `/administrare/specii` M10      | ✅                             | ✅                                  | ✅                                  | ✅ (doar admin)                                             | ✅ form (409 real + notificări)                                                  | ✅ form (ștergere)      | ✅ capturi              | ✅              | ✅     | ✅     | ✅      |
| `/profil`                       | ✅                             | — (fără cereri de listă)            | —                                   | —                                                           | —                                                                                | —                       | ✅ (rute)               | ✅              | ✅     | ✅     | ✅      |

Lățimile: la 768 și 1280 px nici pagina, nici tabelele nu derulează orizontal
(verificat automat, pentru toate cele 22 de rute autentificate × 3 roluri);
la 375 px pagina nu derulează, iar tabelele largi derulează doar în containerul
lor. La 1440 px și 1920 px, M7 a fost verificat separat (cuvintele din
coloana Doză nu se mai rup; DECIZII.md).

### Rebifarea criteriilor „Gata când” (2026-12-07, după migrarea la Node 24 / pnpm 12)

| Fază | Criteriu                                                                                                                        | Dovada de azi                                                                                                                                                                                        |
| ---- | ------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| F0   | `pnpm install && pnpm db:up && pnpm dev` pornește ambele aplicații; lint, typecheck, build trec                                 | `pnpm dev` rulează (web :5173, API :3000) și a servit `test:ui` 161/161; porțile fără cache → exit 0                                                                                                 |
| F1   | `pnpm db:reset` pe bază goală; SEED §9 în intervale; `v_rapeluri` are rânduri                                                   | reset 20:06 → toate valorile în intervale; `v_rapeluri` 74 + 43 de rânduri; pe Docker, seed pe bază goală la pornire                                                                                 |
| F2   | conturile demo intră și văd meniul rolului; ruta interzisă → 403 în API și „Acces interzis” în UI; BR-61–BR-64                  | rute 66/66 (3 roluri); medic pe R3 → 403 prin nginx; testele BR-61–BR-64 în cele 624 ale API-ului                                                                                                    |
| F3   | M3, M4, M5, M10 cap-coadă, cu validări, căutare, filtre, paginare, dezactivare                                                  | rev (stare goală, filtre în URL, butoane pe roluri) + form (validare, 409 real, ștergere cu confirmare) pe toate patru                                                                               |
| F4   | proprietar cu două animale, editare, căutare după telefon, dezactivare cu BR-05                                                 | prin API la 20:23 (tabelul de verificare) + scenariul, pasul 2 prin UI + form (confirmarea dezactivării)                                                                                             |
| F5   | testele 8.1 pentru programări trec; suprapunerea și ora din afara programului refuzate cu mesaje clare                          | testele unitare BR-10–BR-16 trec; 409 la suprapunere afișat în UI (scenariu, pasul 3); în afara programului → 400 cu mesajul din brief; formularul oferă doar intervale din program                  |
| F6   | programare → consultație → linii → închidere; stocul scade și revine; testele BR-2x și BR-3x                                    | scenariul, pașii 4, 6, 7 și 9 (redeschidere) prin UI; testele BR-2x / BR-3x în cele 624                                                                                                              |
| F7   | M1–M10 cap-coadă și scenariul 9.3 pașii 1–7                                                                                     | rute 66/66, revizie 87/87, scenariul 8/8 (dev și Docker)                                                                                                                                             |
| F8   | fiecare raport are date corecte pe seed, cu filtre, grafice și export                                                           | comparația SQL 226 / 0; capturile R1–R6; filtre și grafice în scenariu, pasul 8; exportul PDF al fișei în scenariu; exportul CSV în testele web (`csv.spec.ts`, `rapoarte.spec.tsx`, între cele 296) |
| F9   | `docker compose up --build` pe o mașină curată pornește aplicația cu date demo; scenariul 9.3 complet merge; toate testele trec | copie curată, inclusiv `--no-cache` → `healthy`, seed, la http://localhost:8080 scenariul 8/8 și rute 66/66 (74/74); toate suitele de mai sus trec                                                   |

### Probleme rămase

- La 1200 px (lățime necerută de brief, între 768 și 1280), tabelele din
  `/facturi` și R4 derulează în containerul lor cu 35 px, respectiv 80 px;
  pagina nu derulează. Nu am schimbat aspectul pentru o lățime care nu e în
  criteriile UI.md §7; la 1280 px și la 768 px nu există derulare.
- ~~Varianta scenariului „azi, fără scurtcircuit” n-a rulat~~ — rezolvat pe
  2026-12-08, 09:44–09:54: rulată în dev (de două ori) și pe Docker :8080, 8/8
  de fiecare dată (vezi tabelul scenariului).
