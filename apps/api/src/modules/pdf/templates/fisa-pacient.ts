import { SEX_LABELS, type FisaPacientDto } from '@vetcare/shared';
import type { Content, TableCell } from 'pdfmake/interfaces';
import {
  pdfAge,
  pdfBoolean,
  pdfDateTime,
  pdfDay,
  pdfPerson,
  pdfPhone,
  pdfQuantity,
} from '../pdf-format';

export const TITLU_FISA = 'FIȘA PACIENTULUI';
export const FARA_CONSULTATII = 'Nu există consultații înregistrate.';
export const FARA_VACCINARI = 'Nu există vaccinări înregistrate.';

type Consultatie = FisaPacientDto['consultatii'][number];
type Prescriptie = Consultatie['prescriptii'][number];

const EMPTY = '—';
const orEmpty = (value: string | null) => (value?.trim() ? value : EMPTY);

const labeled = (label: string, value: string): Content => ({
  text: [{ text: `${label}: `, bold: true }, value],
});

function block(title: string, rows: Array<[string, string]>): Content {
  return [
    { text: title, bold: true, fontSize: 12, margin: [0, 0, 0, 4] },
    ...rows.map(([label, value]) => labeled(label, value)),
  ];
}

const sectionTitle = (text: string): Content => ({
  text,
  bold: true,
  fontSize: 12,
  margin: [0, 16, 0, 6],
});

const separator = (): Content => ({
  canvas: [{ type: 'line', x1: 0, y1: 0, x2: 515, y2: 0, lineWidth: 0.5, lineColor: '#adb5bd' }],
  margin: [0, 8, 0, 8],
});

function prescriptie(value: Prescriptie): string {
  const parts = [
    `${value.medicament} — ${pdfQuantity(value.cantitate)} ${value.unitate}`,
    value.doza,
  ];
  if (value.durataZile !== null)
    parts.push(`${value.durataZile} ${value.durataZile === 1 ? 'zi' : 'zile'}`);
  parts.push(value.eliberat ? 'eliberat' : 'rețetă');
  return parts.join(', ');
}

function consultatie(value: Consultatie): Content[] {
  const rows: Content[] = [
    {
      text: `${pdfDateTime(value.dataOra)} — Dr. ${value.medic}`,
      bold: true,
      margin: [0, 0, 0, 2],
    },
  ];
  const optional: Array<[string, string | null]> = [
    ['Greutate', value.greutateKg === null ? null : `${pdfQuantity(value.greutateKg)} kg`],
    ['Temperatură', value.temperatura === null ? null : `${pdfQuantity(value.temperatura)} °C`],
    ['Anamneză', value.anamneza],
    ['Diagnostic', value.diagnostic],
    ['Servicii', value.servicii],
  ];
  for (const [label, text] of optional) if (text?.trim()) rows.push(labeled(label, text));
  if (value.prescriptii.length > 0)
    rows.push({ text: 'Prescripții:', bold: true }, { ul: value.prescriptii.map(prescriptie) });
  if (value.recomandari?.trim()) rows.push(labeled('Recomandări', value.recomandari));
  rows.push(separator());
  return rows;
}

function vaccinari(fisa: FisaPacientDto): Content {
  if (fisa.vaccinari.length === 0) return { text: FARA_VACCINARI, italics: true };
  const header: TableCell[] = ['Vaccin', 'Data administrării', 'Rapel', 'Serie lot', 'Externă'].map(
    (text) => ({ text, bold: true }),
  );
  const rows: TableCell[][] = fisa.vaccinari.map((value) => [
    value.vaccin,
    pdfDay(value.dataAdministrarii),
    value.dataRapel ? pdfDay(value.dataRapel) : EMPTY,
    orEmpty(value.serieLot),
    pdfBoolean(value.externa),
  ]);
  return {
    table: { headerRows: 1, widths: ['*', 85, 70, 70, 45], body: [header, ...rows] },
    layout: 'lightHorizontalLines',
  };
}

/** docs/RAPOARTE.md §8.1. `today` = ziua clinicii, pentru vârsta animalului. */
export function fisaPacientContent(fisa: FisaPacientDto, today: string): Content[] {
  const { animal, proprietar } = fisa;
  const birth = animal.dataNasterii
    ? `${pdfDay(animal.dataNasterii)} (${pdfAge(animal.dataNasterii, today)})`
    : EMPTY;
  return [
    { text: TITLU_FISA, bold: true, fontSize: 16, margin: [0, 0, 0, 12] },
    {
      columns: [
        block('Pacient', [
          ['Nume', animal.nume],
          ['Specie', animal.specie],
          ['Rasă', orEmpty(animal.rasa)],
          ['Sex', SEX_LABELS[animal.sex]],
          ['Data nașterii', birth],
          ['Culoare', orEmpty(animal.culoare)],
          ['Microcip', orEmpty(animal.microcip)],
          ['Sterilizat', pdfBoolean(animal.sterilizat)],
        ]),
        block('Proprietar', [
          ['Nume', pdfPerson(proprietar)],
          ['Telefon', pdfPhone(proprietar.telefon)],
          ['Email', orEmpty(proprietar.email)],
          ['Adresă', orEmpty(proprietar.adresa)],
        ]),
      ],
      columnGap: 20,
    },
    sectionTitle('Vaccinări'),
    vaccinari(fisa),
    sectionTitle('Istoric consultații'),
    ...(fisa.consultatii.length > 0
      ? fisa.consultatii.flatMap(consultatie)
      : [{ text: FARA_CONSULTATII, italics: true }]),
  ];
}
