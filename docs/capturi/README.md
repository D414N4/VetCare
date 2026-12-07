# Capturi de ecran

Capturile sunt generate automat de proiectul Playwright `capturi`
([apps/e2e-ui/tests/screenshots.spec.ts](../../apps/e2e-ui/tests/screenshots.spec.ts)):
fereastră 1440×900, `deviceScaleFactor: 2`, tema luminoasă, datele de seed după
`pnpm db:reset` și scenariul §9.3 (`pnpm test:ui`). Regenerare: `pnpm --filter e2e-ui capturi`.

| Fișier                                                           | Descriere                                                                                                                            |
| ---------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------ |
| [00-login.png](00-login.png)                                     | Pagina de autentificare, cu lista conturilor demo.                                                                                   |
| [01-tablou-de-bord-admin.png](01-tablou-de-bord-admin.png)       | Tabloul de bord al administratorului: programări, rapeluri, facturi neplătite, stoc critic, încasările lunii și programările de azi. |
| [01-tablou-de-bord-receptie.png](01-tablou-de-bord-receptie.png) | Tabloul de bord al recepției: programările de azi, rapelurile apropiate și facturile neîncasate.                                     |
| [01-tablou-de-bord-medic.png](01-tablou-de-bord-medic.png)       | Tabloul de bord al medicului: propriile programări de azi și consultațiile rămase deschise.                                          |
| [M1-proprietari-lista.png](M1-proprietari-lista.png)             | M1 — lista proprietarilor, cu căutare, sortare și paginare.                                                                          |
| [M1-proprietari-adaugare.png](M1-proprietari-adaugare.png)       | M1 — formularul „Adaugă proprietar” deschis în panoul lateral.                                                                       |
| [M1-proprietar-detaliu.png](M1-proprietar-detaliu.png)           | M1 — detaliul unui proprietar, cu animalele lui și acțiunile disponibile.                                                            |
| [M2-animale-lista.png](M2-animale-lista.png)                     | M2 — lista animalelor, filtrabilă după specie, proprietar și stare.                                                                  |
| [M2-animale-adaugare.png](M2-animale-adaugare.png)               | M2 — formularul „Adaugă animal” deschis.                                                                                             |
| [M3-medici.png](M3-medici.png)                                   | M3 — lista medicilor clinicii, cu specializarea, datele de contact și contul asociat.                                                |
| [M4-servicii.png](M4-servicii.png)                               | M4 — catalogul serviciilor, cu categoria, prețul și durata.                                                                          |
| [M5-medicamente-lista.png](M5-medicamente-lista.png)             | M5 — lista medicamentelor, cu stocul curent și alertele de stoc minim și expirare.                                                   |
| [M5-medicamente-adaugare.png](M5-medicamente-adaugare.png)       | M5 — formularul „Adaugă medicament” deschis.                                                                                         |
| [M6-programari-calendar.png](M6-programari-calendar.png)         | M6 — calendarul săptămânal al programărilor, colorat pe medici.                                                                      |
| [M6-programari-adaugare.png](M6-programari-adaugare.png)         | M6 — formularul „Programare nouă” deschis peste calendar.                                                                            |
| [M7-consultatii-lista.png](M7-consultatii-lista.png)             | M7 — lista consultațiilor, cu filtrele de perioadă, medic și stare.                                                                  |
| [M7-consultatie.png](M7-consultatie.png)                         | M7 — consultația completată din scenariu: examen clinic, servicii, prescripție, vaccinare și totalul.                                |
| [M8-vaccinari.png](M8-vaccinari.png)                             | M8 — registrul vaccinărilor, cu rapelurile și originea (clinică sau externă).                                                        |
| [M9-facturi-lista.png](M9-facturi-lista.png)                     | M9 — lista facturilor, cu sumele neîncasate și încasate și filtrele de perioadă, stare și metodă de plată.                           |
| [M9-factura-detaliu.png](M9-factura-detaliu.png)                 | M9 — detaliul unei facturi plătite, cu liniile, plata și acțiunile.                                                                  |
| [M10-utilizatori.png](M10-utilizatori.png)                       | M10 — administrarea conturilor de utilizator.                                                                                        |
| [M10-specii.png](M10-specii.png)                                 | M10 — nomenclatorul speciilor, cu numărul de animale pe specie.                                                                      |
| [R1-fisa-pacientului.png](R1-fisa-pacientului.png)               | R1 — fișa pacientului: date, indicatori și începutul istoricului medical.                                                            |
| [R2-rapeluri.png](R2-rapeluri.png)                               | R2 — rapelurile scadente, cu graficul pe săptămâni și lista de contactat.                                                            |
| [R3-incasari.png](R3-incasari.png)                               | R3 — încasările pe perioadă, cu indicatori, comparația cu perioada anterioară și graficul pe luni.                                   |
| [R4-ocupare.png](R4-ocupare.png)                                 | R4 — gradul de ocupare al fiecărui medic și programările pe săptămâni.                                                               |
| [R5-stoc.png](R5-stoc.png)                                       | R5 — stocul și consumul de medicamente: alerte, valoarea stocului și top 10 după valoarea consumului.                                |
| [R6-specii.png](R6-specii.png)                                   | R6 — statisticile pe specii: consultații, pacienți și venit.                                                                         |
| [PDF-factura.png](PDF-factura.png)                               | Prima pagină a PDF-ului unei facturi plătite.                                                                                        |
| [PDF-fisa-pacientului.png](PDF-fisa-pacientului.png)             | Prima pagină a PDF-ului cu fișa pacientului (R1).                                                                                    |
| [E1-eroare-validare.png](E1-eroare-validare.png)                 | Erorile de validare afișate pe câmpurile formularului „Adaugă proprietar”.                                                           |
| [E2-programare-suprapusa.png](E2-programare-suprapusa.png)       | Refuzul unei programări suprapuse (BR-13), cu mesajul API-ului în notificare.                                                        |
