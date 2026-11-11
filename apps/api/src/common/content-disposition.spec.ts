import { attachmentDisposition, fileNamePart } from './content-disposition';

describe('Content-Disposition pentru fișierele descărcate', () => {
  it('păstrează diacriticele în partea din nume și elimină caracterele periculoase', () => {
    expect(fileNamePart('Tigrișor', 'Pacient')).toBe('Tigrișor');
    expect(fileNamePart('Mița Mică', 'Pacient')).toBe('Mița-Mică');
    expect(fileNamePart('../a/b\\c:"d"*?<>|', 'Pacient')).toBe('a-b-c-d');
    expect(fileNamePart('\r\n', 'Pacient')).toBe('Pacient');
  });

  it('numele ASCII rămâne în forma simplă', () => {
    expect(attachmentDisposition('Fisa-Rudy-2026-11-11.pdf')).toBe(
      'attachment; filename="Fisa-Rudy-2026-11-11.pdf"',
    );
  });

  it('numele cu diacritice primește variantă ASCII și filename* UTF-8', () => {
    expect(attachmentDisposition('Fisa-Tigrișor-2026-11-11.pdf')).toBe(
      'attachment; filename="Fisa-Tigrisor-2026-11-11.pdf"; ' +
        "filename*=UTF-8''Fisa-Tigri%C8%99or-2026-11-11.pdf",
    );
    const header = attachmentDisposition('Fisa-Ăîâșț-2026.pdf');
    expect(header).toContain('filename="Fisa-Aiast-2026.pdf"');
    expect(/^[\x20-\x7e]*$/.test(header)).toBe(true);
  });

  it('caracterele fără echivalent ASCII devin „_” în varianta simplă', () => {
    expect(attachmentDisposition('Fisa-猫-1.pdf')).toBe(
      'attachment; filename="Fisa-_-1.pdf"; filename*=UTF-8\'\'Fisa-%E7%8C%AB-1.pdf',
    );
  });
});
