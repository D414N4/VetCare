export function toNumber(value: number | string): number {
  if (typeof value === 'string' && !value.trim()) {
    throw new TypeError('Valoare numerică invalidă.');
  }
  const result = Number(value);
  if (!Number.isFinite(result)) throw new TypeError('Valoare numerică invalidă.');
  return result;
}
