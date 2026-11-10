export const REASONS = [
  { motiv: 'Consultație', weight: 33, minutes: 30, species: [1, 2, 3, 4, 5, 6, 7] },
  { motiv: 'Control', weight: 18, minutes: 15, species: [1, 2, 3, 4, 5, 6, 7] },
  { motiv: 'Vaccinare', weight: 18, minutes: 15, species: [1, 2, 3] },
  { motiv: 'Deparazitare', weight: 7, minutes: 15, species: [1, 2] },
  { motiv: 'Analize', weight: 8, minutes: 30, species: [1, 2, 3, 4, 5, 6, 7] },
  { motiv: 'Problemă dermatologică', weight: 5, minutes: 30, species: [1, 2] },
  { motiv: 'Intervenție chirurgicală', weight: 6, minutes: 60, species: [1, 2] },
  { motiv: 'Detartraj', weight: 3, minutes: 60, species: [1, 2] },
  { motiv: 'Toaletare', weight: 2, minutes: 60, species: [1, 2, 3] },
] as const;

export type AppointmentReason = (typeof REASONS)[number]['motiv'];
export type ConsultationReason = AppointmentReason | 'Urgență';

export const CLINICAL_TEXT: Record<
  ConsultationReason,
  { history: readonly string[]; diagnoses: readonly string[]; recommendations: readonly string[] }
> = {
  Consultație: {
    history: [
      'Apetit redus de două zile, proprietarul solicită evaluare.',
      'Disconfort la manipulare, fără tratament administrat acasă.',
      'Modificări ale stării generale observate în ultimele zile.',
    ],
    diagnoses: [
      'Otită externă',
      'Gastroenterită acută',
      'Conjunctivită',
      'Infecție urinară',
      'Șchiopătură membrul posterior',
      'Tuse de canisa',
      'Rinotraheită felină',
      'Obezitate',
      'Plagă superficială',
      'Alergie alimentară',
    ],
    recommendations: [
      'Tratament conform prescripției, control peste 7 zile.',
      'Dietă ușoară 3 zile.',
      'Repaus, evitarea efortului.',
    ],
  },
  Control: {
    history: ['Reevaluare după tratamentul prescris la vizita anterioară.'],
    diagnoses: [
      'Evoluție favorabilă',
      'Vindecare completă',
      'Ameliorare parțială, se continuă tratamentul',
    ],
    recommendations: ['Se continuă tratamentul încă 5 zile.', 'Fără recomandări suplimentare.'],
  },
  Vaccinare: {
    history: ['Prezentare pentru vaccinarea periodică; fără semne clinice de boală.'],
    diagnoses: ['Stare generală bună, apt pentru vaccinare'],
    recommendations: ['Rapel conform carnetului de vaccinări.'],
  },
  Deparazitare: {
    history: ['Solicitare deparazitare și verificarea schemei profilactice.'],
    diagnoses: ['Parazitoză intestinală', 'Stare generală bună, deparazitare profilactică'],
    recommendations: ['Repetarea deparazitării peste 3 luni.'],
  },
  Analize: {
    history: ['Recoltare pentru evaluarea parametrilor hematologici și biochimici.'],
    diagnoses: [
      'Analize în limite normale',
      'Insuficiență renală cronică, stadiul II',
      'Anemie ușoară',
    ],
    recommendations: ['Reevaluare peste 30 de zile.', 'Dietă renală.'],
  },
  'Problemă dermatologică': {
    history: ['Prurit și leziuni cutanate, cu evoluție de aproximativ o săptămână.'],
    diagnoses: ['Dermatită alergică', 'Dermatofitoză', 'Piodermită superficială'],
    recommendations: ['Șampon medicamentos de 2 ori pe săptămână.'],
  },
  'Intervenție chirurgicală': {
    history: ['Evaluare preoperatorie și consimțământul proprietarului pentru intervenție.'],
    diagnoses: ['Intervenție fără complicații'],
    recommendations: ['Guler de protecție 10 zile.', 'Control la 7 zile pentru scoaterea firelor.'],
  },
  Detartraj: {
    history: ['Tartru dentar și halenă, se recomandă igienizare sub anestezie.'],
    diagnoses: ['Intervenție fără complicații'],
    recommendations: ['Igienă orală zilnică.', 'Control la 7 zile.'],
  },
  Toaletare: {
    history: ['Prezentare pentru îngrijire și verificarea ghearelor.'],
    diagnoses: ['Stare generală bună'],
    recommendations: ['Fără recomandări suplimentare.'],
  },
  Urgență: {
    history: ['Prezentare fără programare pentru alterarea bruscă a stării generale.'],
    diagnoses: ['Intoxicație alimentară', 'Traumatism', 'Deshidratare severă'],
    recommendations: ['Monitorizare 24 de ore.', 'Revenire imediată dacă starea se agravează.'],
  },
};

export const PRESCRIPTION_PROBABILITY: Partial<Record<ConsultationReason, number>> = {
  Consultație: 0.6,
  Control: 0.2,
  'Problemă dermatologică': 0.8,
  'Intervenție chirurgicală': 1,
  Detartraj: 1,
  Deparazitare: 1,
  Urgență: 0.7,
};
