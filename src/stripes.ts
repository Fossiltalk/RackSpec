import type { Stripe } from './types.js';
import { RackSpecParseError } from './types.js';

// The [color=width_color=width] notation (SPEC.md §4.2), shared by racks and collections

/** Most stripes drawn on one ribbon, so that a tiny repeat cannot freeze the page */
export const MAX_BANDS = 500;

const STRIPES_RE = /^\[([^\[\]]*)\]$/;
const STRIPE_RE = /^([^=]*[^=\s])\s*=(.*)$/;
const STRIPE_WIDTH_RE = /^[1-9]\d{0,3}$/;
const HEX_COLOR_RE = /^#[0-9A-F]{6}$/;

/**
 * Reads a list of stripes. `colorOf` gives the hex value of a color that is not written as hex,
 * such as "$white", and decides what to do about one it does not know.
 */
export function parseStripes(text: string, colorOf: (ref: string) => string): Stripe[] {
  const inner = STRIPES_RE.exec(text)?.[1];
  if (inner === undefined) {
    throw new RackSpecParseError('INVALID_STRIPE', `"${text}" is not a list of stripes. It must start with [ and end with ].`);
  }
  return inner.split('_').map(item => {
    const match = STRIPE_RE.exec(item.trim());
    if (!match) {
      throw new RackSpecParseError('INVALID_STRIPE', `Invalid stripe "${item}" in "${text}". A stripe is written color=width.`);
    }
    const ref = match[1];
    const widthStr = match[2].trim();
    if (!STRIPE_WIDTH_RE.test(widthStr)) {
      throw new RackSpecParseError(
        'INVALID_STRIPE_WIDTH',
        `Invalid stripe width "${widthStr}" in "${text}". Widths are whole numbers from 1 to 9999.`,
      );
    }
    const width = Number(widthStr);
    if (ref.startsWith('#')) {
      if (!HEX_COLOR_RE.test(ref)) {
        throw new RackSpecParseError('INVALID_HEX_COLOR', `Invalid hex color "${ref}" — must be #RRGGBB in uppercase.`);
      }
      return { color: ref, width };
    }
    const color = colorOf(ref);
    return ref.startsWith('$') ? { color, palette: ref.slice(1), width } : { color, unknownColor: ref, width };
  });
}
