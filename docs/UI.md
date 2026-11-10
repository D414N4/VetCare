# VetCare — Specificația interfeței (frontend)

Aplicație React 19 + Vite, cu Mantine 8. Toate textele sunt în română. Rapoartele R1–R6 și tabloul de bord sunt detaliate în `docs/RAPOARTE.md`; aici sunt arhitectura, componentele comune și machetele M1–M10.

## 1. Principii

- **Prietenos și consecvent:** toate listele arată la fel (bara de instrumente, tabel, paginare), toate formularele la fel (câmpuri pe o coloană sau două, butoane „Anulează” / „Salvează” în dreapta jos).
- **Fără pierderi de date:** formularele cu modificări nesalvate cer confirmare la închidere („Aveți modificări nesalvate. Închideți fără să salvați?”).
- **Feedback la fiecare acțiune:** notificare verde la succes („Proprietarul a fost salvat.”), roșie la eroare (mesajul din API), buton cu `loading` cât timp cererea rulează.
- **Confirmare** pentru acțiunile ireversibile sau importante: ștergere, dezactivare, anulare programare, închidere consultație, anulare factură.
- **Stări vizibile:** schelet (`Skeleton`) la încărcare, stare goală cu text și acțiune („Nu există proprietari. Adăugați primul proprietar.”), stare de eroare cu buton „Reîncearcă”.
- **Responsive:** utilizabil de la 375 px lățime. Sub `sm`, meniul lateral devine sertar (burger), tabelele derulează orizontal, formularele trec pe o coloană.
- **Accesibilitate:** fiecare câmp are `label`; butoanele doar cu iconiță au `aria-label` și `Tooltip`; contrast suficient în ambele teme.

## 2. Tema și stilul

`src/theme.ts`:

```ts
export const theme = createTheme({
  primaryColor: 'teal',
  defaultRadius: 'md',
  fontFamily: 'Inter, system-ui, -apple-system, "Segoe UI", Roboto, sans-serif',
  headings: { fontFamily: 'Inter, system-ui, sans-serif', fontWeight: '600' },
  components: {
    Button: { defaultProps: { radius: 'md' } },
    TextInput: { defaultProps: { radius: 'md' } },
    Card: { defaultProps: { withBorder: true, radius: 'md', padding: 'lg' } },
  },
});
```

- Fontul Inter se încarcă din Google Fonts în `index.html` (greutăți 400, 500, 600, 700).
- Tema luminoasă / întunecată: `ColorSchemeScript` + comutator în antet; implicit `auto`.
- Fundalul paginilor: `gray.0` (luminos) / `dark.8` (întunecat); conținutul în `Card`-uri.
- Titlul aplicației „VetCare” cu iconița `IconPaw`.

Culori pentru stări (folosite de `StatusBadge` și în calendar):

| Stare | Culoare Mantine |
|---|---|
| Programare `programata` / `efectuata` / `anulata` / `neprezentat` | `blue` / `teal` / `gray` / `orange` |
| Factură `emisa` / `platita` / `anulata` | `yellow` / `teal` / `gray` |
| Stoc `critic` / `atentie` / `ok` | `red` / `orange` / `teal` |
| Consultație deschisă / închisă | `blue` / `gray` |
| Rapel restant / curând / valabil / efectuat / fără | `red` / `orange` / `teal` / `gray` / `gray` (varianta `light`) |
| Inactiv | `gray`, varianta `outline` |

Graficele folosesc, în ordine, culorile `teal.6`, `blue.6`, `grape.6`, `orange.6`, `cyan.6`, `pink.6`, `lime.7`, `indigo.6` (citite din tema Mantine, ca să se adapteze la tema întunecată). Medicii primesc în calendar o culoare stabilă: `paleta[indexul medicului în lista sortată după id % 8]`.

## 3. Infrastructură

### 3.1 Provider-e (`main.tsx`)

`MantineProvider (theme)` → `DatesProvider ({ locale: 'ro', firstDayOfWeek: 1 })` → `Notifications (position: top-right)` → `ModalsProvider` → `QueryClientProvider` → `AuthProvider` → `RouterProvider`.

`dayjs.locale('ro')` și pluginurile `utc`, `timezone`, `customParseFormat`, `relativeTime`, `isoWeek` se încarcă o singură dată în `utils/dates.ts`. Toate afișările de oră folosesc `FUS_ORAR` din `@vetcare/shared`.

### 3.2 Client API (`api/client.ts`)

- `axios.create({ baseURL: import.meta.env.VITE_API_URL ?? '/api' })`.
- Interceptor de cerere: adaugă `Authorization: Bearer <token>` dacă există.
- Interceptor de răspuns: la 401 (în afară de `/auth/login`) șterge sesiunea și navighează la `/login?redirect=<ruta curentă>`.
- Fiecare resursă are un fișier `api/<resursa>.ts` cu funcții tipizate (`listProprietari(params)`, `createProprietar(body)`…) și hook-uri React Query (`useProprietari(params)`, `useCreateProprietar()`…). Tipurile vin din `@vetcare/shared`.

### 3.3 React Query

- `QueryClient` cu `staleTime: 30_000`, `refetchOnWindowFocus: true`, `retry: (count, error) => count < 1 && !isClientError(error)` (fără reîncercare la 4xx).
- Chei în `api/query-keys.ts`: `['proprietari', 'list', params]`, `['proprietari', 'detail', id]` etc.
- După o mutație reușită se invalidează cheile afectate. Tabel de invalidări obligatorii:

| Mutație | Invalidează |
|---|---|
| Proprietari, animale | `proprietari`, `animale`, `rapoarte` |
| Programări | `programari`, `rapoarte` |
| Consultație și liniile ei | `consultatii`, `programari`, `medicamente`, `vaccinari`, `rapoarte`, `facturi` |
| Facturi | `facturi`, `consultatii`, `rapoarte` |
| Medicamente (intrare/ajustare stoc) | `medicamente`, `rapoarte` |
| Nomenclatoare (medici, servicii, specii) | resursa + `rapoarte` |

### 3.4 Erori (`utils/errors.ts`)

- `getErrorMessage(error)` întoarce `message` din răspunsul API sau „A apărut o eroare neașteptată. Încercați din nou.” / „Serverul nu răspunde. Verificați conexiunea.” (fără răspuns).
- `applyFormErrors(form, error)`: pentru 400 cu `errors`, setează erorile pe câmpurile formularului Mantine (`form.setErrors`) și afișează și notificarea.

### 3.5 Autentificare (`auth/`)

- Token-ul și utilizatorul se păstrează în `localStorage` (`vetcare.token`). La pornire, dacă există token, se apelează `GET /auth/me`; până la răspuns se afișează un `Loader` pe tot ecranul.
- `useAuth()` → `{ utilizator, isAuthenticated, hasRole(...roluri), login(email, parola), logout() }`.
- `RequireAuth` protejează layout-ul; `RequireRole roles={[...]}` protejează rutele pe roluri și afișează pagina „Acces interzis” (iconiță, text „Nu aveți acces la această pagină.”, buton „Înapoi la tabloul de bord”).
- Pagina 404: „Pagina nu a fost găsită.”

### 3.6 Rutare (`router.tsx`)

`createBrowserRouter` cu încărcare leneșă (`lazy`) per pagină. Toate rutele, cu excepția `/login`, sunt copii ai `AppLayout` sub `RequireAuth`.

| Rută | Pagină | Roluri |
|---|---|---|
| `/login` | Autentificare | public |
| `/` | Tablou de bord | A R M |
| `/programari` | M6 Calendar | A R M |
| `/consultatii` | M7 Lista consultațiilor | A R M |
| `/consultatii/:id` | M7 Consultație | A R M |
| `/proprietari` | M1 Lista | A R M |
| `/proprietari/:id` | M1 Detaliu | A R M |
| `/animale` | M2 Lista | A R M |
| `/animale/:id` | R1 Fișa pacientului | A R M |
| `/vaccinari` | M8 Registrul de vaccinări | A R M |
| `/facturi` | M9 Lista | A R M |
| `/facturi/:id` | M9 Detaliu | A R M |
| `/medici` | M3 | A R M |
| `/servicii` | M4 | A R M |
| `/medicamente` | M5 | A R M |
| `/rapoarte/rapeluri` | R2 | A R M |
| `/rapoarte/incasari` | R3 | A |
| `/rapoarte/ocupare` | R4 | A |
| `/rapoarte/stoc` | R5 | A R M |
| `/rapoarte/specii` | R6 | A M |
| `/administrare/utilizatori` | M10 Utilizatori | A |
| `/administrare/specii` | M10 Specii | A |
| `/profil` | Profil și schimbarea parolei | A R M |

Starea listelor (pagină, căutare, filtre, sortare) se păstrează în parametrii URL (`useSearchParams`), ca butonul „Înapoi” să revină la aceeași listă.

## 4. Componente comune (`src/components/`)

| Componentă | Specificație |
|---|---|
| `AppLayout` | `AppShell`: antet 60 px (burger pe mobil, „VetCare”, comutator temă, meniu utilizator cu nume, rol, „Profil”, „Deconectare”), meniu lateral 260 px cu grupurile din §4.1, conținut cu `Container size="xl"`. Link-ul activ e evidențiat. |
| `PageHeader` | Titlu (`Title order={2}`), descriere opțională, breadcrumbs opționale, zonă de acțiuni în dreapta. |
| `ListToolbar` | Câmp de căutare (debounce 300 ms, iconiță lupă, buton de ștergere), filtre (slot), buton principal „Adaugă …” (doar dacă rolul are drept de creare). |
| `DataTable<T>` | Pe `Table` din Mantine: coloane `{ key, header, render?, sortable?, width?, align? }`; antet sortabil (iconiță săgeată); rânduri cu hover, click opțional pe rând; coloană de acțiuni (`ActionIcon`-uri cu tooltip sau `Menu` „⋯”); paginare jos (`Pagination` + „{de}–{până} din {total}” + selector 10/20/50); schelet la încărcare; stare goală; derulare orizontală pe mobil. |
| `FormDrawer` | `Drawer` în dreapta (lățime 480 px, pe mobil ecran complet) pentru formularele de creare/editare; titlu „Adaugă …” / „Editează …”; protecție la modificări nesalvate. |
| `ConfirmAction` | Wrapper peste `modals.openConfirmModal` cu titlu, text, buton de confirmare roșu pentru acțiuni distructive. Varianta cu motiv (`Textarea` obligatoriu) pentru anularea facturii și ajustarea stocului. |
| `StatusBadge` | `kind` (`programare`, `factura`, `stoc`, `consultatie`, `rapel`, `activ`) + `value` → `Badge` cu culoarea și eticheta din §2. |
| `Money` | Afișează `1.234,50 lei`, aliniat la dreapta în tabele. |
| `DateText` | `format`: `date` / `datetime` / `time` / `relative`. |
| `AsyncEntitySelect` | `Select` cu căutare pe server pentru animale și proprietari (`/optiuni?search=`), min 2 caractere, debounce 300 ms, „Nu s-au găsit rezultate”, opțiunea selectată afișată chiar dacă nu e în lista curentă. |
| `MedicSelect`, `SpecieSelect`, `ServiciuSelect`, `MedicamentSelect` | `Select` cu căutare locală pe `/optiuni`. `ServiciuSelect` grupează după categorie și arată prețul; `MedicamentSelect` arată stocul și unitatea și dezactivează opțiunile cu stoc 0 când `requireStock`. |
| `DateRangeFilter` | `DatePickerInput type="range"` + `Menu` cu presetări; valorile `YYYY-MM-DD`. |
| `ActivFilter` | `SegmentedControl`: „Active” / „Inactive” / „Toate”. |
| `KpiCard` | Titlu mic, valoare mare, subtext opțional, variație opțională (săgeată verde/roșie), iconiță, link opțional. |
| `ChartCard` | `Card` cu titlu, filtre opționale și grafic Recharts în `ResponsiveContainer` (înălțime 300 px); stare goală „Nu există date pentru perioada aleasă.” |
| `ExportCsvButton` | Buton cu iconiță `IconFileSpreadsheet`, apelează `exportCsv` (`docs/RAPOARTE.md` §9). |
| `EmptyState`, `ErrorState` | Iconiță, text, acțiune opțională. |
| `ProgramareFormModal` | Folosit din M6, R1, R2, D (§5.6). |
| `VaccinareExternaFormModal` | Folosit din M8 și R1 (§5.8). |

### 4.1 Meniul lateral

| Grup | Element | Iconiță (Tabler) | Rută | Roluri |
|---|---|---|---|---|
| — | Tablou de bord | `IconLayoutDashboard` | `/` | A R M |
| Activitate | Programări | `IconCalendar` | `/programari` | A R M |
| | Consultații | `IconStethoscope` | `/consultatii` | A R M |
| | Facturi | `IconReceipt` | `/facturi` | A R M |
| Evidență | Proprietari | `IconUsers` | `/proprietari` | A R M |
| | Animale | `IconPaw` | `/animale` | A R M |
| | Vaccinări | `IconVaccine` | `/vaccinari` | A R M |
| Nomenclatoare | Medici | `IconUserHeart` | `/medici` | A R M |
| | Servicii | `IconListDetails` | `/servicii` | A R M |
| | Medicamente | `IconPill` | `/medicamente` | A R M |
| Rapoarte | Rapeluri scadente | `IconBellRinging` | `/rapoarte/rapeluri` | A R M |
| | Încasări | `IconChartBar` | `/rapoarte/incasari` | A |
| | Ocuparea medicilor | `IconClockHour4` | `/rapoarte/ocupare` | A |
| | Stoc și consum | `IconPackage` | `/rapoarte/stoc` | A R M |
| | Statistici pe specii | `IconChartPie` | `/rapoarte/specii` | A M |
| Administrare | Utilizatori | `IconShieldLock` | `/administrare/utilizatori` | A |
| | Specii | `IconCategory` | `/administrare/specii` | A |

Elementele pe care rolul nu le are nu se afișează; un grup gol nu se afișează.

## 5. Pagini

Convenții pentru toate machetele de gestiune: titlu cu `PageHeader`; `ListToolbar` + `DataTable`; creare și editare în `FormDrawer`; validarea din frontend oglindește validările API (`docs/API.md`), cu aceleași mesaje; erorile 400 din API se afișează pe câmpuri; după salvare, drawer-ul se închide, lista se reîncarcă și apare notificarea de succes. Butoanele de modificare apar doar pentru rolurile cu drept de scriere (`docs/BRIEF.md` §6).

Mesajele de succes urmează modelul „{Entitatea} a fost salvat(ă).”, „… a fost dezactivat(ă).”, „… a fost șters/ștearsă.”

### 5.0 Autentificare și profil

**`/login`:** card centrat (max 420 px) cu logo, „Autentificare în VetCare”, `email`, `parola` (`PasswordInput`), buton „Intră în cont” (lățime completă, `loading`). Erorile API apar într-un `Alert` roșu deasupra butonului. După login → `redirect` sau `/`. În modul `development`, sub formular apare o casetă cu cele trei conturi demo (`docs/SEED.md` §2), fiecare cu un buton care completează câmpurile.

**`/profil`:** datele contului (doar citire: nume, email, rol, medic asociat) și formularul „Schimbă parola”: parola curentă, parola nouă, confirmarea (trebuie să coincidă: „Parolele nu coincid.”).

### 5.1 M1 — Proprietari

**Lista `/proprietari`**

- Căutare: „Caută după nume, telefon, email sau animal…”. Filtru: `ActivFilter`.
- Coloane: Nume (nume + prenume, link la detaliu), Telefon (`tel:`), Email, Animale (număr, `Badge`), Adăugat la (dată), Stare (doar dacă filtrul e „Toate” sau „Inactive”), Acțiuni (Editează, Dezactivează/Reactivează, Șterge — doar dacă are 0 animale).
- Sortare: nume, adăugat la, animale.

**Formular (drawer):**

| Câmp | Componentă | Obligatoriu | Validare frontend |
|---|---|---|---|
| Nume | `TextInput` | da | 2–60 |
| Prenume | `TextInput` | da | 2–60 |
| Telefon | `TextInput` cu placeholder „07xx xxx xxx” | da | `REGEX_TELEFON` după eliminarea spațiilor |
| Email | `TextInput type=email` | nu | format |
| Adresă | `TextInput` | nu | ≤ 255 |
| Observații | `Textarea autosize` | nu | ≤ 2000 |

**Detaliu `/proprietari/:id`:** antet cu numele, telefonul, emailul, adresa, observațiile și butoanele „Editează”, „Adaugă animal”, „Dezactivează”. Dedesubt, tabelul animalelor proprietarului (nume → fișă, specie, rasă, sex, vârstă, microcip, stare) cu acțiunile „Editează” și „Programare nouă”. Ultima secțiune, „Facturi recente”: ultimele 5 facturi ale proprietarului (`GET /facturi?proprietarId={id}&pageSize=5`), cu număr, dată, total și status.

### 5.2 M2 — Animale și R1

**Lista `/animale`**

- Căutare: „Caută după nume, microcip sau proprietar…”. Filtre: specie, `ActivFilter`.
- Coloane: Nume (link la fișă), Specie, Rasă, Sex, Vârstă, Microcip, Proprietar (link) + telefon, Stare, Acțiuni (Editează, Programare nouă, Dezactivează, Șterge dacă nu are istoric).

**Formular (drawer):**

| Câmp | Componentă | Obligatoriu | Validare / comportament |
|---|---|---|---|
| Proprietar | `AsyncEntitySelect` proprietari | da | Precompletat și blocat când se deschide din detaliul proprietarului |
| Nume | `TextInput` | da | 1–60 |
| Specie | `SpecieSelect` | da | |
| Rasă | `TextInput` | nu | ≤ 80 |
| Sex | `SegmentedControl` Mascul / Femelă | da | |
| Data nașterii | `DatePickerInput`, `maxDate = azi` | nu | Sub câmp, vârsta calculată live |
| Culoare | `TextInput` | nu | ≤ 60 |
| Microcip | `TextInput`, doar cifre, `maxLength 15` | nu | exact 15 cifre |
| Sterilizat | `Switch` | — | |
| Observații | `Textarea` | nu | ≤ 2000 (de exemplu alergii, comportament) |

**Fișa `/animale/:id`:** raportul R1, descris în `docs/RAPOARTE.md`.

### 5.3 M3 — Medici

- Listă: Nume („Dr. Prenume Nume”), Specializare, Telefon, Email, Cont (iconiță bifă dacă `areCont`), Stare, Acțiuni (A: Editează, Dezactivează/Reactivează).
- Filtre: `ActivFilter`. Căutare: nume, specializare.
- Formular: Nume*, Prenume*, Specializare, Telefon, Email.
- Dezactivarea afișează în confirmare: „Contul de utilizator asociat va fi dezactivat și el.” (dacă `areCont`).

### 5.4 M4 — Catalog servicii

- Listă: Denumire, Categorie (`Badge`), Preț (`Money`), Durată („30 min”), Stare, Acțiuni (A).
- Filtre: categorie (`Select`), `ActivFilter`. Sortare: denumire, categorie, preț.
- Formular: Denumire*, Categorie* (`Select` cu etichetele din shared), Preț* (`NumberInput`, `decimalScale 2`, `min 0`, sufix „ lei”, separator zecimal „,”), Durată estimată (`NumberInput`, pas 15, 15–480, implicit 30, sufix „ min”).
- Sub formular, notă: „Modificarea prețului nu afectează consultațiile și facturile existente.”

### 5.5 M5 — Medicamente și stoc

- Listă: Denumire (+ `Badge` „Vaccin”), Formă, U.M., Preț unitar, Stoc curent (bold, colorat după stare), Stoc minim, Stare stoc (`StatusBadge`), Acțiuni.
- Filtre: tip (Toate / Medicamente / Vaccinuri), stare stoc, `ActivFilter`. Sortare: denumire, stoc, preț.
- Acțiuni: „Intrare în stoc” (A R), „Ajustare stoc” (A), „Editează” (A), „Dezactivează” (A).
- Formular creare/editare (A): Denumire*, Este vaccin (`Switch`), Formă (`Select` creabil: comprimate, capsule, suspensie, soluție injectabilă, picături, unguent, pipetă spot-on, doză vaccin), U.M.* (`Select` creabil: buc, ml, g, doză, flacon, pipetă), Preț unitar*, Stoc minim, Stoc inițial (doar la creare).
- **Modal „Intrare în stoc”:** medicamentul (doar citire), stocul curent, Cantitate* (`NumberInput` > 0, 2 zecimale, sufix U.M.), previzualizare „Stoc după intrare: …”.
- **Modal „Ajustare stoc”:** stocul curent, Stoc nou* (≥ 0), Motiv* (5–255, de exemplu „Inventar lunar”, „Produs expirat”), avertisment „Ajustarea înlocuiește stocul curent.”
- Deasupra listei, dacă există medicamente critice: `Alert` portocaliu „{n} medicamente sunt sub stocul minim.” cu link la R5.

### 5.6 M6 — Programări (calendar)

**Pagina `/programari`:** `PageHeader` cu butonul „Programare nouă” (A R); bara de filtre; calendarul.

**Filtre:**

- Medici: `Chip.Group` multiplu cu toți medicii activi, fiecare în culoarea lui; implicit toți. Pentru rolul medic: doar el, fără filtru.
- Statusuri: comutator „Arată anulate și neprezentări” (implicit oprit).

**FullCalendar** (`@fullcalendar/react` 6, pluginurile `timeGrid`, `dayGrid`, `interaction`, locale `ro` din `@fullcalendar/core/locales/ro`):

| Opțiune | Valoare |
|---|---|
| `initialView` | `timeGridWeek` (pe ecran < 768 px: `timeGridDay`) |
| `headerToolbar` | stânga `prev,next today`, centru `title`, dreapta `timeGridDay,timeGridWeek,dayGridMonth` |
| `firstDay` | 1 |
| `hiddenDays` | `[0, 6]` (sâmbătă și duminică) |
| `slotMinTime` / `slotMaxTime` | `08:00` / `18:00` |
| `slotDuration` / `snapDuration` | `00:15` |
| `businessHours` | `{ daysOfWeek: [1,2,3,4,5], startTime: '09:00', endTime: '17:00' }` |
| `selectConstraint`, `eventConstraint` | `'businessHours'` |
| `selectable`, `editable` | `true` doar pentru A R |
| `nowIndicator` | `true` |
| `allDaySlot` | `false` |
| `timeZone` | `'local'` (implicit). Presupunere documentată în README: utilizatorii clinicii au browserul în fusul României. Evenimentele primesc `start`/`end` ca ISO UTC din API; la creare și mutare se trimite `info.start.toISOString()`. |
| `eventTimeFormat` | `HH:mm` |
| `height` | `'auto'` pe desktop |

- **Încărcarea evenimentelor:** funcția `events` a calendarului apelează `GET /programari?de&pana&medicId…` pentru intervalul vizibil (prin React Query, cheie pe interval + filtre).
- **Aspectul unui eveniment:** fundalul în culoarea medicului (varianta deschisă), bordura stângă groasă în culoarea medicului; text: ora, numele animalului și specia, iar pe al doilea rând proprietarul; `anulata` = tăiat și transparent; `neprezentat` = bordură portocalie punctată; `efectuata` = iconiță bifă.
- **Selecție pe calendar** (A R): deschide `ProgramareFormModal` cu data, ora și durata selectate.
- **Click pe eveniment:** deschide `Drawer`-ul de detalii: animal (link la fișă), proprietar + telefon, medic, interval, motiv, status, creat de / la. Acțiuni după status și rol:
  - `programata`: „Editează” (A R), „Anulează programarea” (A R, confirmare), „Marchează neprezentat” (A R, doar după ora de început), „Începe consultația” (A, sau medicul programării; doar dacă ziua programării ≤ azi) → `POST /consultatii { programareId }` → navigare la `/consultatii/:id`.
  - `efectuata`: „Deschide consultația”.
- **Drag & drop și redimensionare** (A R, doar `programata`): confirmare „Mutați programarea lui {animal} la {zi, oră}?”; la confirmare `PATCH /programari/:id`; la eroare sau renunțare `info.revert()` și notificarea cu mesajul API.

**`ProgramareFormModal`:**

| Câmp | Componentă | Obligatoriu | Comportament |
|---|---|---|---|
| Animal | `AsyncEntitySelect` animale | da | Arată „Rex (Câine) — Popescu Ion” |
| Medic | `MedicSelect` | da | |
| Data | `DatePickerInput`, `minDate = azi`, zilele de weekend excluse | da | |
| Durată | `Select`: 15, 30, 45, 60, 90, 120, 180, 240 min | da | implicit 30 |
| Ora | `Select` cu intervalele libere din `GET /programari/intervale-libere` pentru medic, dată și durată | da | Se reîncarcă la schimbarea medicului, datei sau duratei; dacă nu există intervale: „Medicul nu are intervale libere în această zi.” |
| Motiv | `TextInput` cu sugestii (`Autocomplete`): Consultație, Control, Vaccinare, Rapel vaccin, Deparazitare, Analize, Intervenție chirurgicală, Toaletare | da | 3–255 |

La editare, intervalul curent al programării apare și el în lista orelor. Erorile 409 (suprapunere apărută între timp) reîncarcă intervalele și afișează mesajul.

### 5.7 M7 — Consultații

**Lista `/consultatii`**

- Filtre: perioadă (`DateRangeFilter`, implicit ultimele 30 de zile), medic, stare (Toate / Deschise / Închise), facturată (Toate / Da / Nu). Pentru rolul medic, filtrul de medic e implicit pe el (dar poate vedea toate).
- Coloane: Data și ora, Animal (+ specie), Proprietar, Medic, Diagnostic (trunchiat la 60 de caractere, tooltip complet), Stare (`StatusBadge`), Factură (număr + status sau „—”), Acțiuni („Deschide”).
- Buton „Consultație de urgență” (A M): modal cu Animal* (`AsyncEntitySelect`) și, pentru admin, Medic* → `POST /consultatii` → navigare la consultație.

**Consultația `/consultatii/:id`** (macheta principală a medicului)

Structură (desktop: două coloane 8/4; mobil: o coloană):

1. **Antet (lățime completă):** „Consultație — {data, ora}”, `StatusBadge` (Deschisă / Închisă), badge-ul facturii dacă există; pacientul (nume, specie, rasă, sex, vârstă, microcip, link „Fișa pacientului”), proprietarul (nume, telefon), medicul, programarea (dacă există: ora și motivul). Observațiile animalului (de exemplu alergii) apar într-un `Alert` galben dacă există.
2. **Coloana principală:**
   - **Card „Examen clinic”:** Greutate (kg, `NumberInput` 0,01–200, 2 zecimale), Temperatură (°C, 30–45, 1 zecimală; în afara intervalului 37,5–39,5 câmpul primește o descriere portocalie „Valoare în afara intervalului uzual”), Anamneză, Diagnostic (marcat „necesar la închidere”), Recomandări (`Textarea autosize`, min 3 rânduri). Buton „Salvează” activ doar cu modificări; în plus, salvare automată la 2 secunde după ultima modificare (indicator „Salvat” / „Se salvează…” / „Nesalvat”).
   - **Card „Servicii prestate”:** tabel Serviciu, Categorie, Cantitate (`NumberInput` 1–99, modificare imediată cu `PATCH`), Preț aplicat, Valoare, ștergere. Rând de adăugare: `ServiciuSelect` + cantitate + „Adaugă”. Serviciile deja adăugate sunt dezactivate în selector.
   - **Card „Prescripții”:** tabel Medicament, Cantitate + U.M., Doză, Durată (zile), Instrucțiuni, Eliberat (`Badge` „Din clinică” / „Rețetă”), Valoare, ștergere (cu confirmare „Cantitatea va fi readăugată în stoc.” dacă e eliberat). Buton „Adaugă prescripție” → modal: Medicament* (`MedicamentSelect`, doar nevaccinuri, arată stocul), Eliberat din clinică (`Switch`, implicit da; dacă da, cantitatea e limitată la stoc), Cantitate*, Doză* (sugestii: „1 cp la 12 ore”, „1 cp pe zi”, „0,1 ml/kg pe zi”), Durată (zile), Instrucțiuni.
   - **Card „Vaccinări”:** tabel Vaccin, Serie lot, Rapel, ștergere. Buton „Adaugă vaccinare” → modal: Vaccin* (`MedicamentSelect` doar vaccinuri, cu stoc > 0), Data rapelului (`DatePickerInput`, `minDate` = ziua de după consultație, butoane rapide „+21 zile”, „+1 lună”, „+6 luni”, „+1 an”, implicit +1 an), Serie lot, Observații. După adăugare se aplică avertismentul BR-34.
3. **Coloana laterală:**
   - **Card „Total”:** servicii, medicamente eliberate, total (mare, bold). Sub el, acțiunile:
     - „Închide consultația” (dacă e deschisă și `poateModifica`): confirmare cu rezumatul; erorile BR-25 se afișează clar.
     - „Redeschide consultația” (dacă e închisă, fără factură activă, A sau medicul ei).
     - „Emite factura” (A R, consultație închisă fără factură activă) → `POST /facturi` → navigare la factură.
     - „Vezi factura” (dacă există).
   - **Card „Istoric recent”:** ultimele 3 consultații ale animalului (dată, medic, diagnostic), cu link.
   - **Card „Vaccinări active”:** vaccinurile cu rapel viitor ale animalului.

Când `poateModifica` este `false`, toate câmpurile sunt doar pentru citire, butoanele de adăugare și ștergere dispar, iar sus apare un `Alert` gri: „Consultația este închisă.” sau „Consultația aparține altui medic.”.

### 5.8 M8 — Vaccinări

- Lista `/vaccinari`: filtre perioadă (pe data administrării), vaccin, origine (Toate / În clinică / Externe), căutare (animal, proprietar, vaccin, serie). Coloane: Data administrării, Animal (link), Proprietar, Vaccin, Serie lot, Rapel (`DateText` + `StatusBadge` rapel), Origine („Clinică” cu link la consultație / „Externă”), Acțiuni (Editează; Șterge doar pentru externe).
- Buton „Adaugă vaccinare externă” → `VaccinareExternaFormModal`: Animal* (`AsyncEntitySelect`, precompletat dacă se deschide din R1), Vaccin* (`MedicamentSelect` vaccinuri, fără restricție de stoc), Data administrării* (`maxDate = azi`), Data rapelului, Serie lot, Observații (placeholder „Clinica unde s-a administrat”).
- Editarea unei vaccinări: doar Data rapelului, Serie lot, Observații.

### 5.9 M9 — Facturi și încasări

**Lista `/facturi`** cu două tab-uri:

- **„Facturi”:** filtre perioadă (data emiterii), status (`Chip.Group` multiplu, implicit toate), metodă de plată, căutare (număr, proprietar, animal). Coloane: Număr (link), Data emiterii, Proprietar, Animal, Medic, Total (`Money`), Status, Metodă, Data plății, Acțiuni („Încasează” pentru `emisa`, „PDF”). Deasupra tabelului, două `KpiCard`-uri mici din `sumar`: „Emise neîncasate: {total}” și „Încasate: {total}” pentru filtrele curente.
- **„De emis”** (A R): consultațiile închise fără factură activă (`GET /facturi/de-emis`): Data, Animal, Proprietar, Medic, Diagnostic, buton „Emite factura”.

**Detaliul `/facturi/:id`:** antet cu numărul, `StatusBadge`, data emiterii; carduri Client (proprietar), Pacient, Medic, Consultație (link); tabelul liniilor (Denumire, U.M., Cantitate, Preț unitar, Valoare) cu totalul; pentru `platita`: metoda și data plății; pentru `anulata`: motivul. Acțiuni:

- „Încasează” (A R, `emisa`) → modal cu Metoda de plată* (`SegmentedControl` Numerar / Card / Transfer bancar) și totalul de încasat.
- „Anulează factura” (A, `emisa` sau `platita`) → `ConfirmAction` cu motiv obligatoriu; textul explică „După anulare, consultația poate fi redeschisă și refacturată.”
- „Descarcă PDF” → `GET /facturi/:id/pdf` (cerere axios cu `responseType: 'blob'` și descărcare prin link temporar, ca token-ul să fie trimis).

### 5.10 M10 — Administrare

**Utilizatori `/administrare/utilizatori`:** listă Nume complet, Email, Rol (`Badge`), Medic asociat, Stare, Creat la, Acțiuni (Editează, Resetează parola, Dezactivează/Reactivează; pentru contul propriu, dezactivarea și schimbarea rolului sunt indisponibile, cu tooltip explicativ). Filtre: rol, `ActivFilter`. Formular: Nume complet*, Email*, Rol* (`SegmentedControl`), Medic* (vizibil și obligatoriu doar pentru rolul Medic; `MedicSelect` cu `faraCont=true`, plus medicul curent la editare), Parolă* și Confirmare* (doar la creare, cu indicator de complexitate). „Resetează parola” → modal cu parola nouă și confirmarea.

**Specii `/administrare/specii`:** tabel simplu Denumire, Număr animale, Acțiuni (Editează, Șterge dacă numărul e 0); adăugare și editare inline într-un modal mic cu un singur câmp.

## 6. Formatare (`utils/format.ts`)

| Funcție | Rezultat |
|---|---|
| `formatMoney(1234.5)` | `1.234,50 lei` |
| `formatNumber(2.5, 2)` | `2,5` (fără zerouri inutile) |
| `formatDate('2026-11-10')` / ISO | `10.11.2026` |
| `formatDateTime(iso)` | `10.11.2026 09:30` (ora României) |
| `formatTime(iso)` | `09:30` |
| `formatRelativeDays(n)` | `azi`, `mâine`, `ieri`, `în 5 zile`, `acum 3 zile` |
| `formatAge('2023-08-01', azi)` | `3 ani și 3 luni`, `5 luni`, `12 zile`, `1 an` (singular/plural corect) |
| `formatPersonName(nume, prenume)` | `Prenume Nume` |
| `formatMedic(medic)` | `Dr. Prenume Nume` |
| `formatPhone('0722123456')` | `0722 123 456` |
| `formatQuantity(14, 'buc')` | `14 buc` |
| `formatPercent(12.5)` | `12,5%` |

## 7. Lista de verificare UI (pentru fiecare pagină)

- [ ] Titlu și, unde e cazul, descriere.
- [ ] Schelet la încărcare, stare goală, stare de eroare cu „Reîncearcă”.
- [ ] Butoanele de scriere vizibile doar pentru rolurile permise.
- [ ] Validare în frontend cu mesajele din API; erorile API afișate pe câmpuri.
- [ ] Notificări la succes și la eroare; butoane cu `loading`.
- [ ] Confirmare la acțiunile distructive.
- [ ] Filtrele și paginarea păstrate în URL.
- [ ] Afișare corectă în temele luminoasă și întunecată și la 375 px.
- [ ] Fără erori sau avertismente în consola browserului.
