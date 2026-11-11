/** Partea dintr-un nume de fișier care provine din date: doar litere, cifre, `_` și `-`. */
export function fileNamePart(value: string, fallback: string): string {
  return (
    value
      .normalize('NFC')
      .replace(/[^\p{L}\p{N}_-]+/gu, '-')
      .replace(/^-+|-+$/g, '') || fallback
  );
}

const encodeRfc5987 = (value: string) =>
  encodeURIComponent(value).replace(
    /['()*]/g,
    (char) => `%${char.charCodeAt(0).toString(16).toUpperCase()}`,
  );

/**
 * `Content-Disposition: attachment`. Antetele HTTP nu acceptă diacriticele românești, deci numele
 * cu diacritice primește o variantă ASCII în `filename` și numele exact în `filename*` (RFC 6266).
 */
export function attachmentDisposition(filename: string): string {
  const ascii = filename
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^\x20-\x7e]|["\\]/g, '_');
  if (ascii === filename) return `attachment; filename="${filename}"`;
  return `attachment; filename="${ascii}"; filename*=UTF-8''${encodeRfc5987(filename)}`;
}
