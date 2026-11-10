export const REGEX_TELEFON = /^\+?[0-9]{10,15}$/;
export const REGEX_MICROCIP = /^[0-9]{15}$/;
export const REGEX_PAROLA = /^(?=.*[A-Za-z])(?=.*\d).{8,72}$/;
export const MESAJ_TELEFON = 'Telefonul trebuie să aibă între 10 și 15 cifre.';
export const MESAJ_MICROCIP = 'Microcipul trebuie să aibă exact 15 cifre.';
export const MESAJ_PAROLA =
  'Parola trebuie să aibă minim 8 caractere, cu cel puțin o literă și o cifră.';
export const MESAJ_EMAIL = 'Adresa de email nu este validă.';
export const MESAJ_NUME = 'Numele trebuie să aibă între 2 și 60 de caractere.';
export const MESAJ_PRET = 'Prețul trebuie să fie un număr pozitiv, cu cel mult două zecimale.';
