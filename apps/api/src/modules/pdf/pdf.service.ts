import { Inject, Injectable } from '@nestjs/common';
import type { ConfigType } from '@nestjs/config';
import PdfPrinter from 'pdfmake';
import vfs from 'pdfmake/build/vfs_fonts';
import type { Content, TDocumentDefinitions } from 'pdfmake/interfaces';
import { clinicaConfig } from '../../config/clinica.config';
import { pdfDateTime } from './pdf-format';

const font = (name: string) => Buffer.from(vfs[name], 'base64');

@Injectable()
export class PdfService {
  private readonly printer = new PdfPrinter({
    Roboto: {
      normal: font('Roboto-Regular.ttf'),
      bold: font('Roboto-Medium.ttf'),
      italics: font('Roboto-Italic.ttf'),
      bolditalics: font('Roboto-MediumItalic.ttf'),
    },
  });

  constructor(@Inject(clinicaConfig.KEY) readonly clinica: ConfigType<typeof clinicaConfig>) {}

  definition(content: Content[], generatedBy: string, title: string): TDocumentDefinitions {
    const generatedAt = pdfDateTime(new Date());
    return {
      info: { title },
      pageSize: 'A4',
      pageMargins: 40,
      defaultStyle: { font: 'Roboto', fontSize: 10 },
      content: [
        { text: this.clinica.nume, bold: true, fontSize: 14 },
        { text: this.clinica.adresa },
        { text: `Telefon: ${this.clinica.telefon} · Email: ${this.clinica.email}` },
        {
          canvas: [{ type: 'line', x1: 0, y1: 0, x2: 515, y2: 0, lineWidth: 0.5 }],
          margin: [0, 8, 0, 12],
        },
        ...content,
      ],
      footer: (currentPage, pageCount) => ({
        margin: [40, 12, 40, 0],
        fontSize: 8,
        columns: [
          { text: `Generat la ${generatedAt} de ${generatedBy}` },
          { text: `Pagina ${currentPage} din ${pageCount}`, alignment: 'right' },
        ],
      }),
    };
  }

  render(definition: TDocumentDefinitions): Promise<Buffer> {
    return new Promise((resolve, reject) => {
      const document = this.printer.createPdfKitDocument(definition);
      const chunks: Buffer[] = [];
      document.on('data', (chunk: Buffer) => chunks.push(chunk));
      document.on('end', () => resolve(Buffer.concat(chunks)));
      document.on('error', reject);
      document.end();
    });
  }
}
