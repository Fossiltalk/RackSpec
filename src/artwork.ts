import type { RibbonArtwork } from './types.js';
import { resolveStripeColor } from './registry.js';
import { starPoints } from './star.js';
import { MAX_BANDS } from './stripes.js';

/** Star diameters are in these parts of the ribbon's width: 64ths of an inch on a US ribbon */
export const RIBBON_UNITS = 88;

/**
 * Draws a ribbon's stripes and woven stars as SVG elements filling the given box.
 * Devices, frame and texture are separate layers.
 */
export function drawArtwork(artwork: RibbonArtwork, x: number, y: number, w: number, h: number): string {
  const { stripes, stars } = artwork;
  if (stripes.length === 0) {
    return `<rect x="${x}" y="${y}" width="${w}" height="${h}" fill="#CCCCCC"/>`;
  }

  const parts = artwork.angle || artwork.repeat ? [drawBands(artwork, x, y, w, h)] : [drawStripes(artwork, x, y, w, h)];

  if (stars) {
    const radius = ((stars.diameter / RIBBON_UNITS) * w) / 2;
    const fill = resolveStripeColor(stars.color);
    for (const [fx, fy] of stars.at) {
      parts.push(`<polygon points="${starPoints(x + fx * w, y + fy * h, radius)}" fill="${fill}"/>`);
    }
  }

  return parts.join('');
}

/** One run of vertical or horizontal stripes */
function drawStripes({ stripes, orientation }: RibbonArtwork, x: number, y: number, w: number, h: number): string {
  const horizontal = orientation === 'horizontal';
  const total = stripes.reduce((sum, s) => sum + s.width, 0);
  let offset = 0;
  return stripes.map(stripe => {
    const size = (stripe.width / total) * (horizontal ? h : w);
    const fill = resolveStripeColor(stripe.color);
    const rect = horizontal
      ? `<rect x="${x}" y="${(y + offset).toFixed(2)}" width="${w}" height="${size.toFixed(2)}" fill="${fill}"/>`
      : `<rect x="${(x + offset).toFixed(2)}" y="${y}" width="${size.toFixed(2)}" height="${h}" fill="${fill}"/>`;
    offset += size;
    return rect;
  }).join('');
}

type Point = [x: number, y: number];

/** Slanted or repeating stripes */
function drawBands(artwork: RibbonArtwork, x: number, y: number, w: number, h: number): string {
  const { stripes, repeat } = artwork;
  const radians = ((artwork.orientation === 'horizontal' ? 90 : artwork.angle ?? 0) * Math.PI) / 180;
  // The stripes follow one another in this direction: to the right, turned clockwise by the angle
  const [dx, dy] = [Math.cos(radians), Math.sin(radians)];
  const along = ([px, py]: Point) => (px - x) * dx + (py - y) * dy;

  const box: Point[] = [[x, y], [x + w, y], [x + w, y + h], [x, y + h]];
  const start = Math.min(...box.map(along));
  const end = Math.max(...box.map(along));
  const run = repeat ? repeat * w : end - start;
  const total = stripes.reduce((sum, s) => sum + s.width, 0);
  const fills = stripes.map(s => resolveStripeColor(s.color));

  // Each band is painted to the far corner and the next one covers it, which leaves no gaps between them
  const parts: string[] = [];
  let from = start;
  for (let i = 0; i < MAX_BANDS && end - from > 0.005; i++) {
    const points = clip(box, along, from).map(([px, py]) => `${px.toFixed(2)},${py.toFixed(2)}`);
    parts.push(`<polygon points="${points.join(' ')}" fill="${fills[i % stripes.length]}"/>`);
    from += (stripes[i % stripes.length]!.width / total) * run;
  }
  return parts.join('');
}

/** The part of a polygon that is at least `from` along */
function clip(polygon: Point[], along: (p: Point) => number, from: number): Point[] {
  return polygon.flatMap((p, i) => {
    const next = polygon[(i + 1) % polygon.length]!;
    const [a, b] = [along(p) - from, along(next) - from];
    const kept: Point[] = a >= 0 ? [p] : [];
    if (a * b < 0) kept.push([p[0] + ((next[0] - p[0]) * a) / (a - b), p[1] + ((next[1] - p[1]) * a) / (a - b)]);
    return kept;
  });
}
