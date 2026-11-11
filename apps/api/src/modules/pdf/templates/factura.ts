import {
  LINII_FACTURA_INDISPONIBILE,
  METODA_PLATA_LABELS,
  StatusFactura,
  type FacturaDto,
} from '@vetcare/shared';
import type { Content, TableCell } from 'pdfmake/interfaces';
import type { ClinicaConfig } from '../../../config/clinica.config';
import { pdfDate, pdfDateTime, pdfMoney, pdfPerson, pdfPhone, pdfQuantity } from '../pdf-format';

export const MENTIUNE_FACTURA = 'Document intern, fără valoare fiscală. Prețurile includ TVA.';

export interface FacturaPdfData {
  factura: FacturaDto;
  adresaClient: string | null;
  clinica: ClinicaConfig;
}

function statusContent(factura: FacturaDto): Content {
  if (factura.status === StatusFactura.ANULATA)
    return [
      { text: 'ANULATĂ', color: '#c92a2a', bold: true, fontSize: 12 },
      { text: `Motiv: ${factura.motivAnulare ?? ''}`, color: '#c92a2a' },
    ];
  if (factura.status === StatusFactura.PLATITA && factura.metodaPlata && factura.dataPlatii)
    return {
      text: `PLĂTITĂ — ${METODA_PLATA_LABELS[factura.metodaPlata]} — ${pdfDate(factura.dataPlatii)}`,
      bold: true,
      fontSize: 12,
    };
  return { text: 'EMISĂ', bold: true, fontSize: 12 };
}

function block(title: string, lines: string[]): Content {
  return [{ text: title, bold: true, margin: [0, 0, 0, 2] }, ...lines.map((text) => ({ text }))];
}

export function facturaContent({ factura, adresaClient, clinica }: FacturaPdfData): Content[] {
  const header: TableCell[] = [
    'Nr.',
    'Denumire',
    'U.M.',
    'Cantitate',
    'Preț unitar (lei)',
    'Valoare (lei)',
  ].map((text, index) => ({ text, bold: true, alignment: index >= 3 ? 'right' : 'left' }));
  const rows: TableCell[][] = factura.linii.map((linie, index) => [
    String(index + 1),
    linie.denumire,
    linie.unitate,
    { text: pdfQuantity(linie.cantitate), alignment: 'right' },
    { text: pdfMoney(linie.pretUnitar), alignment: 'right' },
    { text: pdfMoney(linie.valoare), alignment: 'right' },
  ]);
  return [
    {
      columns: [
        [
          { text: `FACTURĂ ${factura.numar}`, bold: true, fontSize: 16 },
          { text: `Data emiterii: ${pdfDateTime(factura.dataEmiterii)}` },
        ],
        { stack: [statusContent(factura)], alignment: 'right' },
      ],
      margin: [0, 0, 0, 16],
    },
    {
      columns: [
        block('Furnizor', [
          clinica.nume,
          clinica.adresa,
          `Telefon: ${clinica.telefon}`,
          clinica.email,
        ]),
        block('Client', [
          pdfPerson(factura.proprietar),
          `Telefon: ${pdfPhone(factura.proprietar.telefon)}`,
          ...(adresaClient ? [adresaClient] : []),
        ]),
      ],
      columnGap: 20,
      margin: [0, 0, 0, 10],
    },
    {
      columns: [
        block('Pacient', [`${factura.animal.nume} (${factura.animal.specie})`]),
        block('Medic', [`Dr. ${pdfPerson(factura.medic)}`]),
      ],
      columnGap: 20,
      margin: [0, 0, 0, 16],
    },
    rows.length > 0
      ? {
          table: { headerRows: 1, widths: [24, '*', 40, 55, 75, 75], body: [header, ...rows] },
          layout: 'lightHorizontalLines',
        }
      : { text: LINII_FACTURA_INDISPONIBILE, italics: true },
    {
      text: `Total: ${pdfMoney(factura.total)} lei`,
      bold: true,
      fontSize: 12,
      alignment: 'right',
      margin: [0, 12, 0, 20],
    },
    { text: MENTIUNE_FACTURA, italics: true },
  ];
}
