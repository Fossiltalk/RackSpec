import us from '../collections/us.json';

/**
 * The standard colors, which any rack and any collection can name (SPEC.md §4.3). They are the
 * US collection's colors, where each one's note gives its Defense Department yarn number and the
 * published Pantone match: https://generalstaff.org/BBOW/Colors/US_Military_Heraldic_Colors.htm
 * The physical yarn is authoritative; these values are for screens.
 */
export const PALETTE: Record<string, string> = Object.fromEntries(
  Object.entries(us.colors).map(([name, color]) => [name, color.hex]),
);

/** The hex value of a standard color, or undefined if there is no color with that name */
export function paletteColor(name: string): string | undefined {
  return Object.prototype.hasOwnProperty.call(PALETTE, name) ? PALETTE[name] : undefined;
}
