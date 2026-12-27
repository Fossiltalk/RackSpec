import type { RibbonArtwork } from './types.js';
import { resolveStripeColor } from './registry.js';
import { starPoints } from './star.js';

const RIBBON_WIDTH = 88; // 64ths of an inch: 1-3/8"

/**
 * Draws a ribbon's stripes and woven stars as SVG elements filling the given box.
 * Devices, frame and texture are separate layers.
 */
export function drawArtwork(artwork: RibbonArtwork, x: number, y: number, w: number, h: number): string {
  const { stripes, stars } = artwork;
  if (stripes.length === 0) {
    return `<rect x="${x}" y="${y}" width="${w}" height="${h}" fill="#CCCCCC"/>`;
  }

  const horizontal = artwork.orientation === 'horizontal';
  const total = stripes.reduce((sum, s) => sum + s.width, 0);
  const parts: string[] = [];
  let offset = 0;

  for (const stripe of stripes) {
    const size = (stripe.width / total) * (horizontal ? h : w);
    const fill = resolveStripeColor(stripe.color);
    parts.push(
      horizontal
        ? `<rect x="${x}" y="${(y + offset).toFixed(2)}" width="${w}" height="${size.toFixed(2)}" fill="${fill}"/>`
        : `<rect x="${(x + offset).toFixed(2)}" y="${y}" width="${size.toFixed(2)}" height="${h}" fill="${fill}"/>`,
    );
    offset += size;
  }

  if (stars) {
    const radius = ((stars.diameter / RIBBON_WIDTH) * w) / 2;
    const fill = resolveStripeColor(stars.color);
    for (const [fx, fy] of stars.at) {
      parts.push(`<polygon points="${starPoints(x + fx * w, y + fy * h, radius)}" fill="${fill}"/>`);
    }
  }

  return parts.join('');
}
