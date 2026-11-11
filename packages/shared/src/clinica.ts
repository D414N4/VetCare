export const FUS_ORAR = 'Europe/Bucharest';
export const PROGRAM_CLINICA = {
  zile: [1, 2, 3, 4, 5],
  oraStart: '09:00',
  oraSfarsit: '17:00',
  pasMinute: 15,
  durataMin: 15,
  durataMax: 240,
  durataImplicita: 30,
  minuteLucrateZi: 480,
} as const;

/** Factura anulată ale cărei linii actuale din consultație nu mai dau totalul înghețat (BR-41, BR-44). */
export const LINII_FACTURA_INDISPONIBILE =
  'Consultația a fost modificată după anularea facturii; liniile inițiale nu mai sunt disponibile. Totalul afișat este cel de la emitere.';
