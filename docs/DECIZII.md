# Decizii luate

## 2026-11-10 — F0 — Izolarea mediului

- Context: mediul are Node 24 și pnpm 12; brief-ul cere Node 22 și pnpm 10.
- Decizie: toolchain exclusiv local în `.tmp/toolchain`, cu cache npm în `.tmp/npm-cache`
  și store pnpm în `.pnpm-store`. Fișierele acestea sunt ignorate de git.
- Motiv: păstrarea versiunilor cerute fără instalări globale sau modificări în afara proiectului.
- Actualizare: versiunile au fost înlocuite cu Node 24 și pnpm 12 (vezi „Node.js 24 și pnpm 12”, F8).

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

## 2026-11-10 — F2 — Selectorul pentru asocierea conturilor

- Context: M10 utilizatori din F2 depinde de lista de medici, iar CRUD-ul medicilor este F3.
- Decizie: numai endpoint-ul deja specificat `GET /medici/optiuni` este introdus în F2.
  CRUD-ul și macheta medicilor rămân în F3; modalele de domeniu programări/vaccinări
  se implementează în F5/F6, odată cu endpoint-urile lor.
- Motiv: dependența necesară administrării conturilor, fără anticiparea fazelor de business.

## 2026-11-10 — F2 — Parole și jurnalizare

- Context: bcrypt limitează parola la 72 de octeți, nu la 72 de caractere Unicode;
  jurnalizarea implicită TypeORM poate include hash-uri în parametrii SQL la erori.
- Decizie: regula regex rămâne, însoțită de limita UTF-8 de 72 de octeți cu același mesaj;
  logurile PostgreSQL păstrează nivelurile error/warn, fără SQL, parametri sau hash-uri.
- Motiv: evitarea trunchierii parolelor și a expunerii datelor confidențiale.

## 2026-11-10 — F2 — Conturile istorice

- Context: seed-ul și dezactivarea unui medic păstrează contul său inactiv asociat istoricului.
- Decizie: editarea numelui/emailului nu cere reasocierea unui cont deja inactiv;
  selectarea altui medic sau reactivarea verifică BR-61 integral.
- Motiv: păstrarea istoricului, fără posibilitatea autentificării cu un medic inactiv.

## 2026-11-10 — F2 — Mesaje nespecificate

- Context: unele situații tehnice au cod, dar nu au un mesaj exact în specificație.
- Decizie: rol nepermis — „Nu aveți acces la această resursă.”; token expirat/invalid —
  „Sesiunea a expirat. Autentificați-vă din nou.”; parola nouă identică —
  „Parola nouă trebuie să fie diferită de cea curentă.”.
- Motiv: mesaje românești explicite, fără informații confidențiale.

## 2026-11-10 — F3 — Sugestii cu introducere liberă

- Context: M5 cere Select creabil pentru forma și unitatea medicamentului; Mantine 8
  nu mai oferă vechea proprietate `creatable` pe Select.
- Decizie: `Autocomplete` Mantine cu sugestiile exacte din UI și introducere liberă,
  păstrând limitele câmpurilor din API.
- Motiv: aceeași funcționalitate de business, fără o componentă custom sau o dependență nouă.

## 2026-11-10 — F3 — Reactivarea medicului

- Context: API cere dezactivarea contului la dezactivarea medicului, nu și activarea
  automată la operația inversă.
- Decizie: reactivarea medicului nu reactivează contul; administratorul îl reactivează
  explicit în M10, unde BR-61 verifică asocierea.
- Motiv: un cont dezactivat separat nu trebuie activat implicit.

## 2026-11-10 — F3 — Blocarea medicului și a contului

- Context: dezactivarea medicului și reactivarea simultană a contului foloseau
  ordini inverse de blocare; cursa reală a reprodus răspunsul 500.
- Decizie: medicii vechi/noi se blochează crescător după ID, apoi contul. După lock,
  rolul și asocierea sunt reverificate; schimbarea concurentă produce 409:
  „Contul a fost modificat între timp. Reîncărcați datele și încercați din nou.”
- Motiv: eliminarea deadlock-ului fără retry generic sau schimbarea regulilor BR-61/64.
  Aceeași cursă produce acum două răspunsuri 200 și ambele înregistrări inactive.

## 2026-11-10 — F3 — Adornamentul unității de măsură

- Context: unitățile libere pot conține cifre; incluse în `NumberInput.suffix`,
  acestea pot elimina cifra introdusă sau transforma valoarea 3 în 300.
- Decizie: unitatea rămâne sufix vizual separat, în `rightSection`, cu descriere
  accesibilă; parserul primește numai valoarea numerică. Valorile șir numerice sunt
  marcate explicit. Câmpurile de stoc păstrează introducerea și săgețile tastaturii,
  fără butoanele de incrementare.
- Motiv: păstrarea exactă a cantității pentru orice unitate validă, fără restricții noi.

## 2026-11-10 — F3 — Limite și răspunsuri ale operațiilor de stoc

- Context: acțiunile de stoc modifică medicamentul existent, iar suma poate depăși
  capacitatea `numeric(10,2)`, chiar dacă fiecare intrare este validă.
- Decizie: intrarea și ajustarea răspund 200 cu medicamentul actualizat; depășirea
  limitei stocului este refuzată explicit cu 400, înaintea scrierii.
- Motiv: semantică HTTP de actualizare și evitarea unei erori SQL 500.

## 2026-11-10 — F4 — Dependențele machetelor de fazele ulterioare

- Context: M1/M2 includ „Programare nouă”, iar detaliul proprietarului include
  facturi recente prin `GET /facturi`; acestea aparțin F5, respectiv F7.
- Decizie: acțiunea programării este vizibilă, dar indisponibilă explicit până la F5;
  secțiunea facturilor indică F7, fără apeluri la un endpoint încă neimplementat
  sau afișarea falsă a unui istoric gol. Ambele se conectează în fazele respective.
  Fișa animalului are antetul real și secțiunile marcate F8, conform fazei F4.
- Motiv: păstrarea ordinii fazelor, fără rute premature și fără simularea unor rezultate.

## 2026-11-10 — F4 — Asocieri istorice și transferuri concurente

- Context: schimbarea proprietarului și dezactivările trebuie să rămână coerente,
  inclusiv după adăugarea programărilor în F5.
- Decizie: lock-uri pe proprietarii implicați în ordine crescătoare de ID, apoi pe
  animal; asocierea se reverifică după lock. O asociere schimbată concurent produce
  409 „Proprietarul animalului s-a schimbat între timp. Reîncărcați datele și încercați din nou.”
  Crearea, mutarea și reactivarea animalului cer proprietar activ; editarea
  metadatelor cu asocierea istorică neschimbată rămâne permisă.
- Motiv: eliminarea inversiunilor de lock și păstrarea editabilității istoricului,
  fără selectarea unor referințe inactive pentru date noi.

## 2026-11-10 — F4 — Ștergerea animalelor fără indicator de istoric în DTO

- Context: contractul `AnimalDto` nu include un indicator al istoricului.
- Decizie: acțiunea este etichetată „Șterge (fără istoric)” și cere confirmare;
  API-ul verifică programările, consultațiile și vaccinările și refuză cu 409
  dacă există referințe. Nu se inventează câmpuri sau rute pentru această verificare.
- Motiv: o singură autoritate pentru integritate, cu limitarea explicată în UI.

## 2026-11-10 — F5 — Acțiunile de consultație din calendar

- Context: detaliul programării include deschiderea consultației, implementată în F6.
- Decizie: acțiunea este explicit indisponibilă până la F6, fără cereri premature;
  în F6 se conectează atât deschiderea, cât și navigarea la consultația existentă.
- Motiv: păstrarea ordinii fazelor; programările și tranzițiile lor proprii sunt
  implementate integral în F5.

## 2026-11-10 — F5 — Editarea motivului fără mutarea programării

- Context: BR-12 se referă la programări noi sau mutate; API-ul cere revalidarea
  candidatului la PATCH, fără a detalia editarea exclusivă a metadatelor istorice.
- Decizie: se compară medicul, începutul și durata efective. Dacă sunt neschimbate,
  motivul poate fi editat și în trecut sau cu referințe istorice inactive.
  BR-11, BR-10 și BR-13 rămân validate; BR-12/14 se aplică unui context nou.
  Proprietarul animalului este verificat activ în context nou, coerent cu BR-06.
- Motiv: aplicarea regulii de business din brief fără blocarea istoricului,
  coerent cu editările istorice din F3/F4.

## 2026-11-10 — F5 — Sloturile proprii și istoricul medicilor inactivi

- Context: endpoint-ul intervalelor libere nu primește un ID de exclus, iar
  selectorul medicilor pentru date noi trebuie să rămână limitat la active.
- Decizie: la editare se folosește și calendarul pe zi/medic pentru calculul
  intervalelor excluzând programarea curentă, fără parametri API noi. Calendarul
  implicit cu toți medicii selectați citește istoricul fără filtru de medic;
  un subset explicit păstrează filtrarea. Selectorul de creare rămâne doar activ.
- Motiv: o durată schimbată nu trebuie blocată de propria programare, iar
  dezactivarea unui medic nu trebuie să ascundă istoricul (BR-06).

## 2026-11-10 — F5 — Izolarea verificărilor e2e

- Context: scenariile §8.2 au nevoie de PostgreSQL real și de un seed minimal,
  separat de datele demonstrative și de testele unitare simulate.
- Decizie: `pnpm --filter api test:e2e` pornește API-ul pe loopback și port efemer,
  resetează numai `vetcare_test`, migrează și creează seed-ul minimal. URL-ul este
  obligatoriu, numele bazei este verificat strict și producția este refuzată.
  Nu se modifică ceasul pentru verificările HTTP.
- Motiv: probe repetabile fără atingerea bazei principale sau a altor proiecte.

## 2026-11-10 — F5 — Fusul clinicii în FullCalendar

- Context: fusul local al browserului nu este obligatoriu cel al clinicii, iar
  simpla configurare a unui fus numit fără adaptor produce UTC-coercion în FullCalendar.
- Decizie: calendarul folosește `FUS_ORAR`, cu adaptorul de fus FullCalendar 6.1
  implementat prin dayjs timezone deja instalat. Selecțiile allDay sunt convertite
  explicit la 09:00 în clinică. Nu se adaugă dependențe.
- Motiv: păstrarea acelorași instanțe UTC în API, afișare corectă și reguli identice
  indiferent de fusul browserului, inclusiv în jurul schimbărilor DST.

## 2026-11-10 — F6 — Statusurile mutațiilor clinice

- Context: contractul precizează DTO-ul întors de mutațiile liniilor, dar nu
  indică peste tot statusul HTTP.
- Decizie: creările întorc 201; închiderea, redeschiderea și modificarea ori
  ștergerea liniilor întorc 200 cu consultația completă. Ștergerea unei
  vaccinări externe întoarce 204, coerent cu ștergerile simple existente.
- Motiv: păstrarea DTO-urilor canonice și a convențiilor CRUD, fără rute noi.

## 2026-11-10 — F6 — Consultația altui medic și antetul programării

- Context: consultațiile sunt citibile de toți medicii, dar detaliul unei
  programări a altui medic este refuzat de contractul calendarului F5.
  `ConsultatieDto` conține ID-ul programării, nu ora și motivul acesteia.
- Decizie: pentru un medic care citește consultația altuia, antetul păstrează
  referința programării fără a cere detaliul restricționat ori a oferi
  navigare neautorizată. Datele clinice rămân lizibile. Programările proprii
  se pot încărca și când consultația este închisă.
- Motiv: respectarea ambelor permisiuni, fără extinderea DTO-ului sau a API-ului.

## 2026-11-10 — F6 — Precizia totalurilor și limitele tehnice

- Context: consultația nu are coloană de total; combinația dintre cantitatea
  și prețul valide poate depăși capacitatea unei viitoare facturi.
- Decizie: SQL calculează și rotunjește fiecare linie înainte de însumare,
  fără un cast care ar limita artificial totalul consultației. Două linii
  de 0,5 × 20,15 valorează împreună 20,16. Limita coloanei facturii se
  verifică la emitere în F7. Restituirea care ar depăși capacitatea reală
  a coloanei stocului este refuzată explicit și tranzacția păstrează linia.
- Motiv: fără aritmetică financiară în JavaScript, erori SQL 500 sau limite
  de business suplimentare.

## 2026-11-10 — F6 — Coerența citirilor și ordinea blocărilor

- Context: GET-ul consultației citește antetul, liniile și totalurile în
  interogări separate; vaccinarea clinică și cea externă blocau rândurile
  în ordini diferite.
- Decizie: detaliul consultației se citește într-o tranzacție
  REPEATABLE READ (snapshot comun). Toate mutațiile blochează în ordinea
  consultație → proprietar → animal → medicament; deschiderea din programare
  blochează proprietar → animal → medici → programare.
- Motiv: totaluri coerente cu liniile afișate și fără deadlock-uri (500)
  la operații concurente reale.

## 2026-11-10 — F6 — Prioritatea 403 față de 409 la deschiderea din programare

- Context: o programare poate fi mutată la alt medic între citirea inițială
  și blocarea rândului.
- Decizie: după blocare, dreptul medicului asupra programării (403) se
  verifică înaintea detectării asocierilor schimbate (409). Adminul primește
  409 „Asocierile programării s-au schimbat între timp.”
- Motiv: medicul nu află detalii despre programări care nu mai sunt ale lui,
  iar răspunsul este același cu cel dat fără cursă.

## 2026-11-10 — F6 — Detalii de afișare în M7

- Context: UI.md nu precizează mesajul pentru recepție pe o consultație
  deschisă și nici dimensiunea istoricului.
- Decizie: când `poateModifica` este fals, ecranul este readonly cu mesajul
  „Consultația aparține altui medic.” (și pentru recepție pe consultația
  deschisă) sau „Consultația este închisă.”. „Istoric recent” arată ultimele
  3 consultații ale animalului, fără cea curentă. „Vaccinări active” se
  calculează din primele 100 de vaccinări ale animalului, ultima per vaccin.
- Motiv: cea mai simplă variantă compatibilă cu rolurile și contractul API.

## 2026-11-10 — F6 — Probele reale și ora fixă a seed-ului

- Context: seed-ul fixează „acum” la 12:00 (decizie F1), deci dimineața
  medicul demo poate să nu aibă programări active în ziua curentă.
- Decizie: scripturile de verificare din `.tmp/` creează prin API o
  programare reală pentru azi când nu găsesc una; numărul consultațiilor
  se verifică pe intervalul din SEED §9, nu pe o valoare exactă.
- Motiv: verificări reproductibile indiferent de ora rulării.

## 2026-11-11 — F7 — Tabloul de bord adus din F9

- Context: „Gata când” F7 cere scenariul §9.3 pașii 1–7, iar pasul 1 este
  „tabloul de bord arată programările de azi și rapelurile”; tabloul de bord
  (RAPOARTE §7) aparține fazei F9.
- Decizie: în F7 se implementează exact contractul RAPOARTE §7
  (`GET /api/rapoarte/tablou-de-bord`, `TabloDeBordDto`) și ecranul `/` pe
  roluri. Linkurile KPI către R2 și R5 (`/rapoarte/rapeluri?zile=7`,
  `/rapoarte/stoc?stareStoc=critic`) duc la pagini „În lucru” până la F8.
  „Facturi neplătite” deschide M9 cu `status=emisa` fără perioadă, ca lista
  să corespundă numărului din KPI. F9 rămâne pentru finisare.
- Motiv: criteriul de acceptanță F7 nu se poate verifica altfel; nu se
  modifică baza de date sau regulile de business.

## 2026-11-11 — F7 — Detalii ale tabloului de bord

- Context: RAPOARTE §7 nu precizează pragurile salutului, ordinea
  consultațiilor deschise și indicatorii de facturare pentru medic.
- Decizie: „Bună dimineața” înainte de 12:00, „Bună ziua” până la 18:00,
  apoi „Bună seara” (ora clinicii). Consultațiile deschise se sortează după
  dată crescător (cele mai vechi întâi), maximum 10, cu link „Vezi toate”
  când sunt mai multe. Indicatorii de facturare se calculează pentru toate
  rolurile (tipul este `number`), dar ecranul medicului nu îi afișează.
  Variația încasărilor lipsește când luna trecută are 0 lei. Clic pe o
  programare deschide drawer-ul din M5 (acțiunile pe rol, inclusiv
  „Începe consultația”); acțiunile rapide deschid formularele existente.
- Motiv: variantele cele mai simple compatibile cu RAPOARTE §7 și UI.md.

## 2026-11-11 — F7 — Emiterea și numerotarea facturii

- Context: BR-40–42 nu precizează momentul alocării numărului, ora emiterii
  și depășirea capacității coloanei `facturi.total numeric(10,2)`.
- Decizie: consultația se blochează, se validează BR-40, se calculează
  totalul și abia apoi se apelează `nextval('facturi_numar_seq')`, ca cererile
  refuzate să nu consume numere. `dataEmiterii` este `now()` al tranzacției,
  iar anul din număr este anul ei în fusul RO. Un total peste
  99.999.999,99 lei este refuzat cu 409 „Totalul facturii depășește valoarea
  maximă acceptată.” (constanta `TOTAL_PREA_MARE`). Liniile facturii se citesc
  live din consultație (API.md §14); cât timp factura e activă, consultația
  nu se poate modifica (BR-26). Pentru facturile anulate, vezi mai jos.
- Motiv: numerotare continuă fără goluri evitabile; eroare explicită în loc
  de 500 la overflow.

## 2026-11-11 — F7 — Lista facturilor și accesul

- Context: API.md cere `sumar` pe filtrele curente și rolul medic la
  citire, fără a preciza perioada implicită în UI.
- Decizie: răspunsul listei are tipul shared `FacturiPageDto`
  (`Paginated<FacturaListItemDto>` + `sumar`). Toți medicii citesc toate
  facturile (ca la consultații). M9 pornește implicit cu ultimele 30 de zile,
  ca lista de consultații; un `Chip.Group` de status golit revine la toate
  statusurile; filtrul de status se trimite repetat (`status=a&status=b`).
- Motiv: aceeași convenție ca la celelalte liste; fără filtre goale invalide.

## 2026-11-11 — F7 — Interacțiuni M9 și PDF

- Context: UI.md nu fixează metoda implicită la încasare, validarea
  motivului pe client și textul statusului din PDF.
- Decizie: modalul „Încasează” pornește cu „Numerar”. Motivul anulării se
  validează și în client (5–255 caractere după trim) cu mesajul exact din
  API, afișat pe câmp. PDF-ul afișează statusul curent („EMISĂ”, „PLĂTITĂ — metodă —
  dată”, „ANULATĂ”). Pentru tipuri s-a adăugat `@types/pdfmake` (dev), pachetul
  `pdfmake` fiind cel prevăzut de brief.
- Motiv: cea mai simplă variantă compatibilă cu brief-ul; mesaje identice
  client/server.

## 2026-11-11 — F7 — Pasul 7 din §9.3 în probele reale

- Context: după închidere (pasul 4) consultația nu mai acceptă linii
  (BR-23), deci prescripția peste stoc din pasul 7 nu se poate încerca pe ea.
- Decizie: scriptul `.tmp/F7-scenario.mjs` încearcă prescripția peste stoc
  în consultația din pasul 4, înainte de închidere, și verifică că stocul nu
  se modifică; rezultatul se raportează la pasul 7.
- Motiv: nu creează consultații de urgență rămase deschise în datele demo.

## 2026-11-11 — F7 — Liniile unei facturi anulate după refacturare

- Context: API.md §14 cere ca liniile facturii să fie citite din
  `servicii_prestate` și `prescriptii`, iar `facturi.total` este înghețat
  (BR-41). După anulare, consultația poate fi redeschisă, modificată și
  refacturată (BR-44); liniile actuale nu mai descriu factura anulată
  (revizia independentă F7).
- Decizie: fără schimbare de schemă, o factură `anulata` ale cărei linii
  actuale nu mai dau totalul înghețat (comparat în bani) se întoarce cu
  `linii: []`. Detaliul M9 și PDF-ul afișează în locul tabelului mesajul
  „Consultația a fost modificată după anularea facturii; liniile inițiale nu
  mai sunt disponibile. Totalul afișat este cel de la emitere.” Facturile
  emise și plătite își arată mereu liniile (consultația lor e blocată).
- Motiv: respectă contractul API fără tabel nou de linii (care ar fi cerut
  câmpuri neprevăzute de brief) și nu mai prezintă linii false pe un
  document anulat.

## 2026-11-11 — F8 — Continuarea după milestone-ul Nota 1

- Context: sarcina inițială se încheia la F7; după închiderea ei, cererea
  a fost „Continuă de unde ai rămas, conform `docs/PROGRES.md`”.
- Decizie: se lucrează la F8 (Rapoarte R1–R6), cu același proces pe fază
  (checklist, teste, verificare reală, revizie independentă, tag `faza-F8`).
- Motiv: F8 este următoarea fază din `docs/BRIEF.md` §9.1.

## 2026-11-11 — F8 — Perioadă cu o singură limită

- Context: RAPOARTE.md („Reguli comune”) spune doar „Lipsă → valorile
  implicite din fiecare raport”, fără cazul în care lipsește numai `de` sau
  numai `pana`.
- Decizie: limita lipsă primește valoarea implicită a raportului pentru acea
  limită, apoi se aplică validările comune (`pana < de` → 400, peste 366 de
  zile → 400). `de = pana` este permis (o zi).
- Motiv: cea mai simplă variantă compatibilă cu specificația; același
  comportament pentru R3, R4, R5 și R6.

## 2026-11-11 — F8 — Programările viitoare din R1 pentru medic

- Context: R1 cere programările viitoare ale animalului „prin repository”,
  fără filtru pe medic, dar BRIEF §6 dă medicului acces de citire „doar ale
  lui” la programări (`GET /api/programari` aplică deja regula din F5).
- Decizie: pentru rolul `medic`, `programariViitoare` și
  `sumar.nrProgramariViitoare` conțin doar programările lui; admin și
  recepție le văd pe toate.
- Motiv: ordinea de prioritate din BRIEF §0.2; fișa nu ocolește ACL-ul
  programărilor.

## 2026-11-11 — F8 — Mesaje de validare pentru filtrele rapoartelor

- Context: RAPOARTE.md dă mesajele doar pentru perioadă.
- Decizie: R2 `zile` în afara 1–365 → „Orizontul trebuie să fie între 1 și
  365 de zile.”; `includeRestante` → „Filtrul pentru restanțe nu este
  valid.”; `specieId` → „Specia trebuie să fie un identificator valid.”;
  `medicamentId` → „Vaccinul trebuie să fie un identificator valid.”; R4
  `medicId` → „Medicul trebuie să fie un identificator valid.” (listă
  invalidă: „Lista medicilor nu este validă.”); R5 `stareStoc` → „Starea
  stocului nu este validă.”, `esteVaccin` → „Filtrul pentru vaccin nu este
  valid.”. Toate răspund 400 în forma din BRIEF §5.4.
- Motiv: mesaje în română, în stilul celor existente; parametrii invalizi
  nu ajung în SQL.

## 2026-11-11 — F8 — Rotunjiri și valori lipsă în R3

- Context: formula `variatiePct` nu precizează rotunjirea; SQL-ul pentru
  `procent` dă `NULL` când totalul perioadei este 0.
- Decizie: `variatiePct` se rotunjește la o zecimală (jumătatea se
  rotunjește departe de zero), `null` dacă perioada anterioară are 0;
  `procent` `NULL` devine 0.
- Motiv: aceeași precizie ca procentele calculate în SQL (`round(…, 1)`);
  contractul declară `procent: number`.

## 2026-11-11 — F8 — Sumare calculate în serviciu (R1, R2, R4, R5)

- Context: RAPOARTE.md cere ca sumarele R2 și R5 să fie calculate în
  serviciu, dă `zileLucratoare` (R4) doar ca valoare folosită în SQL și
  ordonează `urmatorulRapel` (R1) doar după `dataRapel`.
- Decizie: R1 — la aceeași `dataRapel`, `urmatorulRapel` este vaccinarea
  cu `id` mai mic. R2 — `restante` = `zileRamase < 0`, `urmatoarele7Zile` =
  `0 ≤ zileRamase ≤ 7` (ca indicatorul `rapeluri_7_zile` din tabloul de
  bord), `faraProgramare` = `!areProgramare`. R4 — `zileLucratoare` = zilele
  luni–vineri din perioadă, calculate în JS cu aceeași regulă ca CTE-ul
  `zile`. R5 — SQL-ul rulează o singură dată fără filtre, sumarul se face
  din toate rândurile (valorile în bani adunate în bani întregi), iar
  `stareStoc` / `esteVaccin` se aplică în memorie (variantă permisă de
  specificație).
- Motiv: cea mai simplă implementare a definițiilor; o singură citire a
  stocului pentru sumar și tabel.

## 2026-11-11 — F8 — Instantaneu consistent pentru R3, R4 și R6

- Context: R3, R4 și R6 rulează mai multe interogări; o plată sau o
  programare salvată între ele ar putea face ca Σ pe luni ≠ total.
- Decizie: interogările acestor rapoarte rulează secvențial într-o
  tranzacție `REPEATABLE READ` (doar citire). R1, R2 și R5 nu au nevoie.
- Motiv: controlul de consistență din RAPOARTE.md (Σ `peLuni` = total)
  trebuie să fie adevărat și sub încărcare.

## 2026-11-11 — F8 — Numele fișierului PDF al fișei pacientului

- Context: RAPOARTE.md cere `Fisa-<NumeAnimal>-<AAAA-LL-ZZ>.pdf`, dar
  numele poate conține spații, diacritice sau caractere nepermise în antet,
  iar Node refuză valori de antet non-Latin-1.
- Decizie: în nume se păstrează literele (inclusiv diacriticele), cifrele,
  `_` și `-`; orice alt caracter devine `-` („Rex Test” → `Fisa-Rex-Test-…`),
  iar un nume gol devine „Pacient”. `Content-Disposition` are
  `filename="…"` ASCII (diacriticele eliminate) și, când e nevoie,
  `filename*=UTF-8''…` (RFC 6266 / RFC 5987). Data este ziua de azi în
  ora României.
- Motiv: browserele salvează numele cu diacritice, clienții vechi primesc
  varianta ASCII, iar antetul rămâne valid.

## 2026-11-11 — F8 — Detaliile PDF-ului fișei pacientului

- Context: §8.1 enumeră conținutul, fără coloanele exacte sau cazurile
  goale ale fiecărei secțiuni.
- Decizie: tabelul de vaccinări are coloanele Vaccin, Data administrării,
  Rapel, Serie lot, Externă (Da/Nu); fără vaccinări apare „Nu există
  vaccinări înregistrate.”. În blocul unei consultații, rândurile fără
  valoare (greutate, temperatură, anamneză etc.) nu se afișează;
  prescripția apare ca „Meloxicam — 0,5 ml, 0,1 ml/zi, 5 zile, eliberat”.
  Vârsta se calculează față de ziua de azi din ora României, cu aceleași
  forme ca în interfață („3 ani și 1 lună”, „5 luni”, „12 zile”).
- Motiv: document lizibil, fără rânduri „—” repetate; aceleași texte ca pe
  ecran.

## 2026-11-11 — F8 — Testele rapoartelor

- Context: F8 nu introduce reguli BR noi; regula de numire a testelor se
  aplică regulilor BR-xx.
- Decizie: testele rapoartelor sunt numite după raport („R3: …”); testul
  stării stocului în R5 poartă și codul „BR-52”. `reflect-metadata` se
  încarcă în setup-ul testelor unitare (după `pg-types`), pentru specurile
  care validează DTO-uri fără să importe întâi `@nestjs/common`.
- Motiv: trasabilitate față de RAPOARTE.md; testele de validare nu depind
  de ordinea importurilor.

## 2026-11-11 — F8 — Exportul CSV al rapoartelor

- Context: RAPOARTE.md §9 fixează separatorul, BOM-ul și numele
  `<raport>_<AAAA-LL-ZZ>.csv`, dar nu formatul fiecărei coloane și nici
  numele celor două fișiere din R5.
- Decizie: numerele întregi se scriu fără zecimale, celelalte cu două
  (virgulă zecimală); procentele rămân numere, cu „(%)” în antet, sumele
  cu „(lei)”, iar „Zile rămase” din R2 este numărul de zile (negativ
  pentru restanțe). Luna din R3 apare ca „nov. 2026”, iar zilele de
  acoperire fără consum ca „∞”. În R5, „Export necesar comandă” salvează
  `necesar_comanda_<azi>.csv` (doar `critic` + `atentie`), iar „Export tot”
  `stoc_consum_<azi>.csv`. Exportul folosește rândurile afișate, cu
  filtrele active.
- Motiv: fișierele se deschid corect în Excel cu setări românești, iar
  coloanele rămân numerice.

## 2026-11-11 — F8 — Filtrele și încărcarea rapoartelor

- Context: RAPOARTE.md listează filtrele și presetările fiecărui raport,
  fără comportamentul lor în URL sau la schimbare.
- Decizie: filtrele stau în URL (`de`, `pana`, `medicId` repetat,
  `stareStoc`, `esteVaccin`, `zile`, `includeRestante`, `specieId`,
  `medicamentId`); valorile invalide revin la cele implicite ale API-ului,
  iar un interval ales pe jumătate rămâne ciornă și nu trimite cereri; dacă
  selectorul se închide înainte de a doua dată (Mantine golește atunci
  câmpul), ciorna se anulează și perioada aplicată rămâne. La
  schimbarea filtrelor rămân afișate datele anterioare până sosesc cele
  noi. Presetări: în R3 perioadele „curente” se opresc azi (ca valoarea
  implicită a API-ului); în R4 săptămâna și lunile sunt întregi, pentru că
  ocuparea include programările viitoare; în R5 ultimele 30/60/90 de zile;
  în R6 ultimele 12 / 6 luni, anul curent și anul trecut. Orizontul din R2
  are opțiunile numerice 7/14/30/60/90, cu eticheta „Orizont (zile)”.
- Motiv: linkurile din tabloul de bord și butonul Înapoi păstrează
  filtrele, ecranul nu clipește la fiecare schimbare, iar controlul
  orizontului încape la 375 px.

## 2026-11-11 — F8 — Graficele rapoartelor

- Context: RAPOARTE.md indică tipul fiecărui grafic, nu și grupările,
  culorile sau tratarea valorilor zero.
- Decizie: R2 grupează rapelurile pe săptămâni ISO (luni–duminică),
  tăiate la azi și la capătul orizontului, plus o bară „Restante” când
  restanțele sunt incluse. R4 colorează gradul de ocupare verde sub 70%,
  portocaliu între 70% și 90% și roșu peste 90%, afișează toate
  săptămânile perioadei (și cele cu 0) și numărul de zile lucrătoare;
  opțiunile de medic vin din raportul nefiltrat. Topul 10 din R5 exclude
  medicamentele fără consum; graficele R6 includ doar speciile cu valori,
  iar axa X le afișează pe toate. Axele numerice au format românesc,
  legenda păstrează ordinea datelor, iar paleta începe cu cele 8 culori din
  UI.md §2, în ordine, urmate de 3 culori ale temei Mantine pentru
  graficele cu mai multe serii; toate sunt lizibile și în modul întunecat.
- Motiv: grafice fără bare goale înșelătoare, lizibile pe ambele teme.

## 2026-11-11 — F8 — Fișa pacientului (R1) în interfață

- Context: R1 înlocuiește secțiunile „în lucru” din `/animale/:id` (F4);
  RAPOARTE.md descrie conținutul, nu și starea tab-urilor sau acțiunile
  pentru pacienții inactivi.
- Decizie: tab-ul activ stă în URL
  (`?tab=istoric|vaccinari|greutate|programari`), iar etichetele arată
  numărul de elemente („Istoric medical (7)”). Acțiunile Editează /
  Dezactivează / Șterge din F4 rămân pentru admin și recepție. Pentru
  animal sau proprietar inactiv (BR-06), „Programare nouă”, „Consultație
  de urgență” și „Adaugă vaccinare externă” sunt dezactivate, cu
  explicația „Animalul sau proprietarul este inactiv.”. Consultația fără
  diagnostic are titlul „Fără diagnostic”; anamneza rămâne în detaliul
  consultației. Rapelul efectuat are badge plin, „fără rapel” badge
  deschis. Salvarea unei vaccinări externe afișează o notificare de
  succes. Numele PDF-ului se ia din
  `Content-Disposition` (`filename*`), cu rezerva `Fisa-<nume>-<azi>.pdf`,
  pentru că CORS nu expune antetul. `rapelStatus` s-a mutat în
  `vaccinari/common.ts`, folosit de M8 și de R1.
- Motiv: linkuri directe către un tab, fără acțiuni care ar eșua cu 400 și
  același calcul al rapelului în registrul de vaccinări și în fișă.

## 2026-11-11 — F8 — Ajustări de afișare comune

- Context: verificarea în browser a rapoartelor (1280 px, 375 px, temă
  întunecată) a scos la iveală detalii de afișare nespecificate.
- Decizie: numeralele respectă acordul („1 zi”, „19 zile”, „20 de zile”,
  `formatCount` în interfață, `pdfCount` în PDF), inclusiv vârsta
  animalului și durata prescripțiilor din fișă și din PDF-ul ei. Lunile și
  zilele săptămânii se scriu cu minusculă, deși
  locale-ul `ro` din dayjs le scrie cu majusculă: etichetele R3 și ale
  graficului din tabloul de bord sunt „nov. 2026” (RAPOARTE.md, R3), iar
  data din tabloul de bord „Miercuri, 11 noiembrie 2026”. Sumele din KPI-uri
  folosesc `formatMoney` (inclusiv KPI-ul de încasări din tabloul de bord,
  care era aliniat greșit), iar `Money` moștenește mărimea textului din
  tabel. Badge-urile nu se rup pe două rânduri, titlul KpiCard nu se
  înfășoară sub iconiță, statisticile medicilor din R4 sunt pe rânduri. În
  tabelele late (R2, R5) coloana „Acțiuni” rămâne fixată la dreapta la
  derularea orizontală, cu nuanța rândului critic. Tooltip-urile
  graficelor folosesc separatorul „: ”, iar axa graficului de greutate are
  loc pentru „8,25 kg”. Pagina R6 se numește `StatisticiSpeciiPage`.
- Motiv: texte corecte în limba română și tabele utilizabile la 1280 px,
  fără ca acțiunile să ajungă în afara ecranului.

## 2026-11-11 — F8 — Identificatorii din rută în afara cheilor `integer`

- Context: API.md §1 cere ca `:id` să fie validat cu `ParseIntPipe`, altfel
  400 „Identificator invalid.”. `ParseIntPipe` acceptă orice întreg, așa că
  `GET /api/rapoarte/fisa-pacient/99999999999` (și orice altă rută `/:id`)
  ajungea în PostgreSQL ca depășire de `integer` și întorcea 500 (găsit la
  revizia F8).
- Decizie: `idPipe` rămâne un `ParseIntPipe`, dar acceptă doar valori între
  1 și 2147483647, ca filtrele de identificatori din DTO-uri; în afara
  intervalului răspunde 400 „Identificator invalid.”. `0` și valorile
  negative, care înainte dădeau 404, primesc și ele 400.
- Motiv: niciun identificator generat de baza de date nu iese din acest
  interval, iar clientul primește mesajul din specificație, nu o eroare
  internă.

## 2026-11-11 — F8 — Zilele calendaristice independente de fusul browserului

- Context: BRIEF.md §5.2 cere ca regulile pe zile („azi”, filtre pe zile)
  să folosească `Europe/Bucharest` indiferent de fusul serverului, iar
  README.md presupune browserul clinicii în același fus. Revizia testelor
  F8 a arătat că, pe obiectele dayjs `tz`, `add`, `subtract`, `startOf` și
  `endOf` mută ziua când browserul are altă oră de vară decât București:
  în America, „Luna trecută” din R3/R4 se termina pe 1 noiembrie, iar
  rapelul implicit „+1 an” al unei vaccinări din octombrie cădea pe 1
  octombrie.
- Decizie: aritmetica pe zile, luni și ani se face pe ziua clinicii ca
  dată UTC (`calendarDay` din `utils/dates.ts`), ca `dayjs.utc` din API:
  perioadele rapide (R3–R6 și cele comune), vârsta, rapelul propus, data
  minimă a rapelului, perioadele implicite de 30 de zile și intervalul
  calendarului. `clinicNow()` și `clinicDate()` rămân pentru ora clinicii
  și pentru afișare. Testele schimbă fusul procesului (`vi.stubEnv('TZ')`)
  și compară rezultatele cu cele din București. Limită rămasă, în afara
  mediului documentat: în câteva fusuri din emisfera sudică (de exemplu
  `Australia/Sydney`, `Pacific/Auckland`, `America/Santiago`),
  `clinicDate('AAAA-LL-ZZ')` afișează ziua precedentă pentru duminica din
  an în care se schimbă ora locală.
- Motiv: perioadele și datele propuse nu depind de fusul browserului sau
  al mașinii care rulează testele, fără o dependență nouă.

## 2026-11-11 — F8 — Node.js 24 și pnpm 12

- Context: după închiderea F8, utilizatorul a cerut Node 24 și pnpm 12 în
  locul versiunilor 22 și 10 și actualizarea brief-ului. Înlocuiește
  versiunile din „Izolarea mediului” (F0); toolchain-ul rămâne local în
  `.tmp/toolchain`.
- Decizie: BRIEF.md §2 și §3 cer Node.js 24 LTS și pnpm 12.x;
  `package.json` are `packageManager: pnpm@12.18.0`, `engines`
  `node >=24 <25` și `pnpm >=12 <13`, iar `@types/node` urcă la 24;
  `.nvmrc` este 24. pnpm 11+ nu mai citește setările din `.npmrc` (în afară
  de autentificare) și nici câmpul `pnpm` din `package.json`, așa că ele
  s-au mutat în `pnpm-workspace.yaml`: `storeDir`, `cacheDir`,
  `engineStrict`, `onlyBuiltDependencies` devine `allowBuilds` (cu
  `@parcel/watcher` și `@scarf/scarf` refuzate explicit, ca înainte), iar
  `manage-package-manager-versions=false` devine `pmOnFail: error`;
  `.npmrc` a fost șters. `stateDir` nu se mai poate seta în proiect: pnpm
  are `updateNotifier: false`, iar activarea toolchain-ului din README
  exportă `pnpm_config_state_dir=.tmp/pnpm-state`. Politica implicită
  `minimumReleaseAge` (o zi) a respins `immer@11.2.10` (dependență a
  recharts, publicată cu o zi înainte), rezolvat doar acesta la 11.2.9.
  Lockfile-ul are noul format pnpm 12; în afară de `@types/node`,
  `undici-types` și `immer`, versiunile pachetelor nu s-au schimbat.
- Motiv: cererea explicită a utilizatorului; o versiune greșită de pnpm
  eșuează în loc să descarce altă versiune în afara proiectului, iar
  protecția față de pachetele abia publicate rămâne activă.

## 2026-12-07 — F9 — Imaginile Docker

- Context: BRIEF §3.6 cere Dockerfile-uri multi-stage cu `turbo prune`, fără
  versiuni de imagine; proiectul rulează pe Node 24.22.2 și pnpm 12.18.0
  (BRIEF §2, actualizat la F8).
- Decizie: imaginile pornesc de la `node:24.22.2-alpine`, instalează în
  imagine `pnpm@12.18.0` și `turbo@2.11.10` (versiunile din lockfile) și
  folosesc `nginx:1.28.0-alpine` pentru web. Imaginea API se obține cu
  `pnpm --filter api deploy --prod --legacy` (doar dependențele de producție,
  inclusiv `@vetcare/shared` construit), plus `dist/`; rulează ca utilizatorul
  `node`. `turbo prune` nu copiază `tsconfig.base.json`, care se adaugă
  explicit în etapa de build.
- Motiv: versiuni fixate exact, reproductibile, aceleași ca în dezvoltare;
  `pnpm deploy` este mecanismul pnpm pentru `node_modules` de producție
  într-un workspace.

## 2026-12-07 — F9 — `.dockerignore` per aplicație

- Context: contextul de build al ambelor imagini este rădăcina monorepo-ului
  (necesar pentru `turbo prune`), iar Docker citește un `.dockerignore` doar
  din rădăcina contextului.
- Decizie: fișierele se numesc `apps/api/Dockerfile.dockerignore` și
  `apps/web/Dockerfile.dockerignore` (convenția BuildKit pentru un ignore
  specific Dockerfile-ului); exclud `.git`, `node_modules`, `dist`, `.env`,
  `.docker-data`, `.tmp`, `.pnpm-store`, `docs`.
- Motiv: un `.dockerignore` simplu în `apps/<app>/` ar fi ignorat de Docker.

## 2026-12-07 — F9 — Variabile pentru Compose

- Context: API-ul asculta doar pe `127.0.0.1`, inaccesibil din containerul
  nginx; Compose avea porturile și directorul de date fixe, iar testul pe o
  copie curată trebuie să ruleze lângă baza de dezvoltare.
- Decizie: variabila opțională `HOST` (implicit `127.0.0.1`, `0.0.0.0` în
  imagine); în Compose, `DB_PORT`, `API_PORT`, `WEB_PORT` și `DB_DATA_DIR`
  cu valorile implicite 5432 / 3000 / 8080 / `./.docker-data/postgres`.
  `JWT_SECRET` are în Compose implicit valoarea demonstrativă din
  `.env.example` (aceeași ca în BRIEF §3.5), suprascrisă dintr-un `.env` la
  rădăcină; `.env.example` de la rădăcină listează variabilele. Porturile
  `db` și `api` se publică doar pe `127.0.0.1`; aplicația se folosește prin
  nginx pe 8080.
- Motiv: `docker compose up --build` trebuie să meargă pe o mașină curată
  fără configurare; valorile implicite nu ies din mașina locală, iar orice
  instalare reală își setează propriul secret.

## 2026-12-07 — F9 — Pagina „În lucru” și marcajele de fază

- Context: `navigation.ts` păstra numărul fazei pentru fiecare intrare
  (tabloul de bord marcat F9, deși e livrat din F7), folosit doar de pagina
  provizorie „În lucru”.
- Decizie: marcajele și `InProgressPage` au fost eliminate; `src/pages.ts`
  asociază fiecare rută din meniu cu pagina ei, iar un test verifică
  corespondența completă.
- Motiv: toate paginile sunt implementate; marcajele nu mai aveau rol
  funcțional.

## 2026-12-07 — F9 — Numele DTO-ului pentru serviciile prestate

- Context: Swagger avertiza la pornire „Duplicate DTO detected:
  UpdateServiciuDto” (DTO-ul din nomenclatorul de servicii și cel pentru
  liniile consultației aveau același nume).
- Decizie: DTO-ul din consultații se numește `UpdateServiciuPrestatDto`.
- Motiv: schema OpenAPI nu mai amestecă cele două contracte; contractul HTTP
  rămâne neschimbat.

## 2026-12-07 — F9 — Tabelele pe ecrane medii și late

- Context: la 768 px meniul lateral (260 px, vizibil de la `sm`, cum cere
  `docs/UI.md` §1) lasă conținutului ~426 px, iar tabelele foloseau o lățime
  minimă fixă (720–1100 px) și derulau orizontal la 768 px; R2, R5, M5 și M9
  derulau și la 1280 px. Cerința F9: fără derulare orizontală la 768 și
  1280 px; tabelele derulează doar sub `sm`.
- Decizie: (1) lățimea minimă a tabelelor se aplică doar sub `sm` (regulă CSS
  globală pe `Table.ScrollContainer`); (2) coloanele secundare au
  `hiddenBelow: 'md' | 'lg'` și se ascund doar cât meniul lateral e vizibil
  și ecranul e sub prag (768–991 px, respectiv 768–1199 px); pe mobil și pe
  ecranele late se văd toate; (3) acțiunile de rând din `DataTable` stau într-un
  meniu „⋯” (varianta prevăzută de `docs/UI.md` §3.3), cu conținutul montat
  permanent ca rolurile să rămână verificabile în teste; (4) R2 grupează
  informația în celule (data + zile rămase, animal + specie, vaccin + ultima
  administrare, proprietar + telefon + email trunchiat cu tooltip), iar
  „Programează” (R2) și „Intrare în stoc” (R5) devin butoane-iconiță cu
  tooltip. Nicio coloană cerută de `docs/RAPOARTE.md` nu dispare la 1280 px,
  iar exporturile CSV păstrează coloanele separate.
- Motiv: respectă meniul lateral de la `sm` din `docs/UI.md` și elimină
  derularea fără a pierde informație; testul Playwright de rute verifică
  automat 375 / 768 / 1280 px pentru toate rutele și rolurile.

## 2026-12-07 — F9 — Testele de acceptanță prin browser

- Context: F9 cere teste prin interfață pentru scenariul §9.3 și un test de
  fum pe toate rutele; brief-ul nu fixează unealta.
- Decizie: pachet nou `apps/e2e-ui` cu `@playwright/test` (devDependency),
  `pg` pentru pregătirea datelor scenariului și Chromium instalat în proiect
  (`PLAYWRIGHT_BROWSERS_PATH=0`, comanda `pnpm --filter e2e-ui browsers`).
  `pnpm test:ui` rulează pe `UI_BASE_URL` (implicit `http://localhost:8080`,
  Docker; `http://localhost:5173` în dezvoltare), cu fusul `Europe/Bucharest`.
  Pachetul nu are script `test`, deci `pnpm test` rămâne suita unitară.
- Motiv: Playwright e standardul pentru teste în browser, rulează local fără
  instalări globale și verifică consola, răspunsurile 5xx și dispunerea.

## 2026-12-07 — F9 — Scenariul §9.3 în afara programului clinicii

- Context: pasul 3 cere o programare „azi” la primul interval liber; în afara
  programului (L–V, 09:00–17:00, ora României) sau în weekend nu există
  intervale libere azi, iar regulile BR-10/BR-11 nu se modifică.
- Decizie: `apps/e2e-ui/tests/scenario.spec.ts` cere intervalele libere de
  azi pentru Dr. Ana Popescu. Dacă există, programarea se face prin interfață
  la primul interval („azi, prin interfață”). Dacă nu, testul inserează
  direct în baza de date (`UI_DATABASE_URL`, implicit baza de dezvoltare) o
  programare `programata` azi, la ultimul interval de 30 de minute deja
  trecut în care medicul e liber („scurtcircuit în afara programului”). Doar
  crearea programării se scurtcircuitează; pașii 4–9 rulează prin interfață.
  Refuzul suprapunerii se verifică mereu prin interfață: formularul arată
  doar intervale libere, așa că testul alege un interval (azi, respectiv în
  următoarea zi lucrătoare), un alt animal îl ocupă prin API înainte de
  „Salvează”, iar formularul afișează 409 „Medicul are deja o programare în
  intervalul ales.”; programarea de test se anulează apoi. Pasul 7 se face
  înainte de închiderea consultației (decizia din F7). Varianta și ora
  rulării se scriu în `.tmp/e2e-ui/scenariu-ultima-rulare.json`. Scenariul
  cere date de seed proaspete (`pnpm db:reset`), altfel se oprește cu mesaj
  clar (microcipul lui Tigrișor există deja).
- Motiv: nu falsifică ora serverului și nu slăbește regulile de business;
  scenariul rămâne reproductibil la orice oră.

## 2026-12-07 — F9 — Cantitatea prescripției peste stoc

- Context: câmpul „Cantitate” din „Adaugă prescripție” avea maximul egal cu
  stocul; Mantine readuce valoarea la maxim la ieșirea din câmp, deci o
  cantitate peste stoc devenea în tăcere „tot stocul”, iar mesajul „Stoc
  insuficient…” cerut de §9.3 pasul 7 nu apărea niciodată.
- Decizie: maximul câmpului rămâne doar limita API (1000); depășirea stocului
  este raportată de validarea existentă cu mesajul „Stoc insuficient pentru
  …: disponibil …” (și de API cu 409, dacă stocul se schimbă între timp).
- Motiv: utilizatorul vede de ce cererea nu e posibilă în loc să elibereze
  din greșeală tot stocul (BR-29). Corectură în codul fazei F7.

## 2026-12-07 — F9 — Tabelele consultației la lățimi intermediare

- Context: în M7 (consultație), cardul principal ocupă 8/12 din conținut.
  Tabelele „Servicii prestate”, „Prescripții” și „Vaccinări” cu toate
  coloanele derulau orizontal la 768–1280 px, iar la 1440 px coloana „Doză”
  rupea cuvintele la mijloc (pagina folosește `overflow-wrap: anywhere`).
- Decizie: coloana laterală apare de la `lg` (1200 px). „Durată” și
  „Instrucțiuni” se pliază sub „Doză” până la 1920 px. „Categorie” și „Preț
  aplicat” se ascund la 768–991 px, iar insigna „Eliberat” trece sub numele
  medicamentului. Acțiunile pe rând sunt pictograme cu tooltip și
  `aria-label`. Tabelele liniilor folosesc `overflow-wrap: break-word`.
- Motiv: fără derulare orizontală la 768 și 1280 px (UI.md §7), fără să se
  piardă informație. Corectură în codul fazei F7.

## 2026-12-07 — F9 — Validarea nativă a browserului

- Context: formularele de vaccinare (M8, consultație), prescripție,
  serviciu prestat și urgență nu aveau `noValidate`. Browserul afișa bula
  lui nativă, în engleză („Please fill out this field.”), în locul erorilor
  Mantine în română.
- Decizie: toate formularele folosesc `noValidate`; validarea rămâne cea din
  `@mantine/form` și cea din API.
- Motiv: mesajele de validare sunt în română, pe câmp (UI.md §7). Corectură
  în codul fazelor F4 și F7.

## 2026-12-07 — F9 — Capturile de ecran și PDF-urile ca imagine

- Context: F9 cere capturi în `docs/capturi/`, inclusiv prima pagină a
  PDF-ului facturii și a fișei pacientului. Chromium headless nu randează
  PDF-uri.
- Decizie: proiectul Playwright `capturi` (`pnpm --filter e2e-ui capturi`)
  generează capturile. PDF-urile se descarcă prin API și se randează cu
  `pdfjs-dist` (devDependency doar în `apps/e2e-ui`) pe un canvas. `pnpm
  test:ui` rulează doar proiectele `scenariu`, `rute` și `revizie`, deoarece
  capturile modifică fișiere comise.
- Motiv: capturile se pot regenera reproductibil pe orice sistem de operare,
  fără unelte externe. Pachetul nu ajunge în aplicație.
