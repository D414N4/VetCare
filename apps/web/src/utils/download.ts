/** Salvează un fișier primit de la API prin descărcarea lui din browser. */
export function saveBlob(blob: Blob, filename: string): void {
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.append(link);
  link.click();
  link.remove();
  URL.revokeObjectURL(url);
}

/** Numele din `Content-Disposition`, preferând varianta exactă `filename*` (RFC 6266). */
export function filenameFromDisposition(header: unknown): string | null {
  if (typeof header !== 'string') return null;
  const encoded = /filename\*=UTF-8''([^;]+)/i.exec(header)?.[1];
  if (encoded) {
    try {
      return decodeURIComponent(encoded.trim());
    } catch {
      // Valoare codată greșit; se folosește varianta ASCII.
    }
  }
  return /filename="([^"]+)"/i.exec(header)?.[1] ?? null;
}
