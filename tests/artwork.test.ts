import { describe, it, expect } from 'vitest';
import { drawArtwork, renderSpec } from '../src/index.js';
import { getDefaultRegistry } from '../src/registry.js';
import { PALETTE } from '../src/data/palette.js';

const { entries } = getDefaultRegistry();

/** These have no official widths behind them, or are not 1-3/8" across their stripes */
const NOT_88_WIDE: Record<string, number> = {
  'navy-puc': 80, // worn sideways, so the stripes cross the 1-1/4" direction
  'mfo-medal': 22,
  'un-medal': 18,
};

const own = [...entries.values()].filter(e => !e.aliasOf);

/** Stripes as "color width" pairs, for comparing with a specification */
function stripes(id: string): string {
  return entries.get(id)!.stripes.map(s => `${s.color.slice(1)} ${s.width}`).join(', ');
}

function rects(svg: string) {
  return [...svg.matchAll(/<rect x="([\d.]+)" y="([\d.]+)" width="([\d.]+)" height="([\d.]+)" fill="([^"]+)"/g)]
    .map(m => ({ x: +m[1]!, y: +m[2]!, w: +m[3]!, h: +m[4]!, fill: m[5]! }));
}

describe('ribbon artwork', () => {
  it.each(own.map(e => [e.id, e] as const))('%s has stripes totalling 1-3/8" in known colors', (id, entry) => {
    const total = entry.stripes.reduce((sum, s) => sum + s.width, 0);
    expect(total).toBeCloseTo(NOT_88_WIDE[id] ?? 88, 6);
    for (const { color } of entry.stripes) {
      if (color.startsWith('$')) expect(PALETTE).toHaveProperty(color.slice(1));
    }
  });

  // Written out from the cited specification, not copied from the registry
  it.each([
    ['army-dsc', 'old-glory-red 8, white 4, ultramarine-blue 64, white 4, old-glory-red 8'],
    ['bronze-star', 'white 2, scarlet 36, white 2, ultramarine-blue 8, white 2, scarlet 36, white 2'],
    ['navy-dsm', 'navy-blue 36, lemon-yellow 16, navy-blue 36'],
    ['navy-commendation', 'myrtle-green 8, white 12, myrtle-green 48, white 12, myrtle-green 8'],
    ['navy-e', 'old-gold 4, white 8, navy-blue 64, white 8, old-gold 4'],
    ['rvn-campaign', 'gherkin-green 4, white 12, gherkin-green 20, white 16, gherkin-green 20, white 12, gherkin-green 4'],
  ])('%s matches its specification', (id, expected) => {
    expect(stripes(id)).toBe(expected);
  });

  it('the Gallantry Cross center has 32 red and 162 yellow threads', () => {
    const center = entries.get('rvn-cross-gallantry')!.stripes.slice(1, -1);
    const threads = (color: string) =>
      center.filter(s => s.color === color).reduce((sum, s) => sum + (s.width * 194) / 40, 0);
    expect(threads('$old-glory-red')).toBeCloseTo(32, 6);
    expect(threads('$golden-yellow')).toBeCloseTo(162, 6);
  });

  it('the Navy Presidential Unit Citation runs blue, gold, red from top to bottom', () => {
    const drawn = rects(drawArtwork(entries.get('navy-puc')!, 10, 20, 88, 80));
    expect(drawn).toEqual([
      { x: 10, y: 20, w: 88, h: 34, fill: PALETTE['cobalt-blue'] },
      { x: 10, y: 54, w: 88, h: 12, fill: PALETTE['old-gold'] },
      { x: 10, y: 66, w: 88, h: 34, fill: PALETTE['apple-red'] },
    ]);
  });

  it.each(['army-moh', 'navy-moh'])('%s has five white stars inside the ribbon', id => {
    const art = drawArtwork(entries.get(id)!, 0, 0, 133, 36);
    const stars = [...art.matchAll(/<polygon points="([^"]+)" fill="#FFFFFF"/g)];
    expect(stars).toHaveLength(5);
    for (const [, points] of stars) {
      for (const point of points!.split(' ')) {
        const [x, y] = point.split(',').map(Number);
        expect(x).toBeGreaterThan(0);
        expect(x).toBeLessThan(133);
        expect(y).toBeGreaterThan(0);
        expect(y).toBeLessThan(36);
      }
    }
  });

  it('a registry override can use horizontal stripes and stars', () => {
    const svg = renderSpec('rack/v1;br:us-army;custom', {
      registry: [{
        id: 'custom', name: 'Custom', branch: ['us-army'], orientation: 'horizontal',
        stripes: [{ color: '#111111', width: 1 }, { color: '#222222', width: 1 }],
        stars: { color: '#333333', diameter: 7, at: [[0.5, 0.5]] },
      }],
    });
    const [top, bottom] = rects(svg);
    expect(bottom!.x).toBe(top!.x);
    expect(bottom!.y).toBeGreaterThan(top!.y);
    expect(svg).toContain('fill="#333333"');
  });
});

describe('unit award frames', () => {
  it('Army unit awards are framed and Navy ones are not', () => {
    expect(entries.get('army-vua')!.frame).toBe('gold');
    for (const id of ['navy-puc', 'navy-nuc', 'navy-muc']) expect(entries.get(id)!.frame).toBe('none');
  });
});
