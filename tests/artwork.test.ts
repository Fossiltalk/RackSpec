import { describe, it, expect } from 'vitest';
import { drawArtwork, renderSpec } from '../src/index.js';
import { getDefaultRegistry } from '../src/registry.js';
import { PALETTE } from '../src/palette.js';

const { entries } = getDefaultRegistry();

function rects(svg: string) {
  return [...svg.matchAll(/<rect x="([\d.]+)" y="([\d.]+)" width="([\d.]+)" height="([\d.]+)" fill="([^"]+)"/g)]
    .map(m => ({ x: +m[1]!, y: +m[2]!, w: +m[3]!, h: +m[4]!, fill: m[5]! }));
}

describe('ribbon artwork', () => {
  it('the Gallantry Cross center has 32 red and 162 yellow threads', () => {
    const center = entries.get('rvn-cross-gallantry')!.stripes.slice(1, -1);
    const total = center.reduce((sum, s) => sum + s.width, 0);
    const threads = (color: string) =>
      center.filter(s => s.color === color).reduce((sum, s) => sum + (s.width * 194) / total, 0);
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
    const art = drawArtwork(entries.get(id)!, 0, 0, 132, 36);
    const stars = [...art.matchAll(/<polygon points="([^"]+)" fill="#FFFFFF"/g)];
    expect(stars).toHaveLength(5);
    for (const [, points] of stars) {
      for (const point of points!.split(' ')) {
        const [x, y] = point.split(',').map(Number);
        expect(x).toBeGreaterThan(0);
        expect(x).toBeLessThan(132);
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
    for (const id of ['navy-puc', 'navy-nuc', 'navy-muc']) expect(entries.get(id)!.frame ?? 'none').toBe('none');
  });
});
