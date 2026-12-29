const LENGTH_RE = /^(?:(\d+(?:\.\d+)?)|(?:(\d+) )?(\d+)\/([1-9]\d*)) (in|mm)$/;

/** "1 3/8 in", "0.5 in" or "32 mm" in inches, or null if the text is not a length */
export function readLength(text: unknown): number | null {
  const match = typeof text === 'string' ? LENGTH_RE.exec(text) : null;
  if (!match) return null;
  const [, decimal, whole = '0', top, bottom, unit] = match;
  const value = decimal !== undefined ? Number(decimal) : Number(whole) + Number(top) / Number(bottom);
  return unit === 'mm' ? value / 25.4 : value;
}
