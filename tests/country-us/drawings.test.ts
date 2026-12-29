import { readFileSync } from 'node:fs';
import { describe as group, it, expect } from 'vitest';
import { ALL_RIBBONS, PALETTE, renderSpec } from '../../src/index.js';
import { isSkipped } from '../countries.js';

const describe = group.skipIf(isSkipped('us'));

// What every collection must match is in tests/country/designs.test.ts. These tests go further for the US ones.

/**
 * Hard rules: every ribbon must match the official specification transcribed in
 * specifications/us/. Those files are written from the sources, never from collections/, so a
 * failure here means the artwork changed. Correct the artwork, or, if the transcription is
 * wrong, correct it against the source it cites.
 */

interface RibbonRecord {
  status: 'official' | 'secondary' | 'unsourced';
  source?: string;
  reason?: string;
  orientation?: 'horizontal';
  frame?: 'gold';
  /** [width in inches, yarn number], left to right or top to bottom */
  stripes?: [string, string][];
  stars?: { count: number; diameter: string; yarn: string };
}

function read<T>(file: string): Record<string, T> {
  return JSON.parse(readFileSync(new URL(`../../specifications/us/${file}`, import.meta.url), 'utf8'));
}

const yarns = read<{ name: string; palette: string; pantone: string | null; hex: string | null }>('yarns.json');
const ribbons = read<RibbonRecord>('ribbons.json');
const dimensions = read<string>('dimensions.json');

const PX_PER_INCH = 96;
/** SVG coordinates are rounded to 1/100 px, so a position can be off by half of that twice */
const TOLERANCE = 0.0101;

/** "1 3/8" or "9/16" in inches */
function inches(text: string): number {
  return text.split(' ').reduce((sum, part) => {
    const [top, bottom = '1'] = part.split('/');
    return sum + Number(top) / Number(bottom);
  }, 0);
}
const px = (text: string) => inches(text) * PX_PER_INCH;

const registry = new Map(ALL_RIBBONS.map(r => [r.id, r]));
const own = ALL_RIBBONS.filter(r => !r.aliasOf);
const measured = Object.entries(ribbons).filter(([, r]) => r.stripes) as [string, RibbonRecord & { stripes: [string, string][] }][];

/** Reads a drawn ribbon back from the finished SVG */
function drawn(id: string) {
  const svg = renderSpec(`rack/v1;br:us-army;tx:flat;${id}`, { onWarning() {} });
  const group = svg.match(/<g[^>]*>([\s\S]*?)<\/g>/)![1]!;
  const number = (tag: string, name: string) => Number(tag.match(new RegExp(` ${name}="([\\d.]+)"`))![1]);
  const boxes = [...group.matchAll(/<rect[^>]*>/g)].map(([tag]) => ({
    x: number(tag, 'x'),
    y: number(tag, 'y'),
    w: number(tag, 'width'),
    h: number(tag, 'height'),
    fill: tag.match(/ fill="([^"]+)"/)![1]!,
    band: tag.includes('stroke-width') ? number(tag, 'stroke-width') : 0,
  }));
  const stars = [...group.matchAll(/<polygon points="([^"]+)" fill="([^"]+)"/g)].map(([, points, fill]) => ({
    fill,
    points: points!.split(' ').map(p => p.split(',').map(Number) as [number, number]),
  }));
  return { stripes: boxes.filter(b => b.fill !== 'none'), frame: boxes.find(b => b.fill === 'none'), stars };
}

describe('the specification record itself', () => {
  it('covers every ribbon that has its own artwork, and nothing else', () => {
    expect(Object.keys(ribbons).sort()).toEqual(own.map(r => r.id).sort());
  });

  it.each(Object.entries(ribbons))('%s cites a source or says why it has none', (_, record) => {
    if (record.status === 'unsourced') {
      expect(record.reason).toBeTruthy();
      expect(record.stripes).toBeUndefined();
    } else {
      expect(record.source).toBeTruthy();
      expect(record.stripes).toBeDefined();
    }
  });

  it.each(measured)('%s: transcribed stripes add up to the full ribbon', (_, record) => {
    const total = record.stripes.reduce((sum, [width]) => sum + inches(width), 0);
    const across = record.orientation === 'horizontal' ? dimensions.horizontalWeaveWidth! : dimensions.ribbonWidth!;
    expect(total).toBeCloseTo(inches(across), 6);
  });
});

describe('yarn colors', () => {
  it.each(Object.entries(yarns))('%s is the published color', (_, yarn) => {
    expect(PALETTE).toHaveProperty(yarn.palette);
    if (yarn.hex) expect(PALETTE[yarn.palette]).toBe(yarn.hex);
  });
});

describe('ribbon designs', () => {
  it.each(measured)('%s: stripes have the specified order, yarn and width', (id, record) => {
    const { stripes } = registry.get(id)!;
    const total = stripes.reduce((sum, s) => sum + s.width, 0);
    const across = record.stripes.reduce((sum, [width]) => sum + inches(width), 0);

    expect(stripes.map(s => s.color)).toEqual(record.stripes.map(([, yarn]) => `$${yarns[yarn]!.palette}`));
    stripes.forEach((s, i) => {
      expect((s.width / total) * across).toBeCloseTo(inches(record.stripes[i]![0]), 6);
    });
  });

  it.each(measured)('%s: is drawn at the specified size', (id, record) => {
    const { stripes, frame, stars } = drawn(id);
    const horizontal = record.orientation === 'horizontal';

    // Overall size
    const left = Math.min(...stripes.map(s => s.x));
    const top = Math.min(...stripes.map(s => s.y));
    const width = Math.max(...stripes.map(s => s.x + s.w)) - left;
    const height = Math.max(...stripes.map(s => s.y + s.h)) - top;
    if (record.frame) {
      const band = px(dimensions.frameBand!);
      expect(frame!.band).toBeCloseTo(band, 6);
      expect(frame!.w + band).toBeCloseTo(px(dimensions.unitEmblemWidth!), 6);
      expect(frame!.h + band).toBeCloseTo(px(dimensions.unitEmblemHeight!), 6);
      expect(Math.abs(width + 2 * band - px(dimensions.unitEmblemWidth!))).toBeLessThan(2 * TOLERANCE);
    } else {
      expect(frame).toBeUndefined();
      expect(Math.abs(width - px(dimensions.ribbonWidth!))).toBeLessThan(2 * TOLERANCE);
      expect(Math.abs(height - px(dimensions.ribbonHeight!))).toBeLessThan(2 * TOLERANCE);
    }

    // Each stripe's position, size and color, in proportion to the drawn ribbon
    const across = record.stripes.reduce((sum, [w]) => sum + inches(w), 0);
    const scale = (horizontal ? height : width) / across;
    let offset = 0;
    expect(stripes).toHaveLength(record.stripes.length);
    record.stripes.forEach(([w, yarn], i) => {
      const s = stripes[i]!;
      expect(Math.abs((horizontal ? s.y - top : s.x - left) - offset * scale)).toBeLessThan(2 * TOLERANCE);
      expect(Math.abs((horizontal ? s.h : s.w) - inches(w) * scale)).toBeLessThan(2 * TOLERANCE);
      expect(horizontal ? s.w : s.h).toBeCloseTo(horizontal ? width : height, 1);
      expect(s.fill).toBe(yarns[yarn]!.hex ?? PALETTE[yarns[yarn]!.palette]);
      offset += inches(w);
    });

    // Woven stars
    expect(stars).toHaveLength(record.stars?.count ?? 0);
    for (const star of stars) {
      const ys = star.points.map(p => p[1]);
      const tip = star.points[0]!;
      const centerY = Math.min(...ys) + px(record.stars!.diameter) / 2;
      const radii = star.points.filter((_, i) => i % 2 === 0).map(([x, y]) => Math.hypot(x - tip[0], y - centerY));
      for (const r of radii) expect(Math.abs(2 * r - px(record.stars!.diameter))).toBeLessThan(0.05);
      expect(star.fill).toBe(yarns[record.stars!.yarn]!.hex);
    }
  });

  it('every alias is drawn exactly like the ribbon it stands for', () => {
    for (const alias of ALL_RIBBONS.filter(r => r.aliasOf)) {
      expect(drawn(alias.id), alias.id).toEqual(drawn(alias.aliasOf!));
    }
  });
});

describe('device sizes', () => {
  it.each([
    ['stcb1', 'navy-gcm', 'campaignStar'],
    ['stg1', 'navy-commendation', 'decorationStar'],
  ])('%s on %s is the specified diameter', (device, ribbon, dimension) => {
    const svg = renderSpec(`rack/v1;br:us-navy;tx:flat;${ribbon}~${device}`);
    const points = svg.match(/<polygon points="([^"]+)"/)![1]!.split(' ').map(p => p.split(',').map(Number));
    const [tipX, tipY] = points[0]!;
    // Tip to center is one radius; the center is level with the middle of the ribbon
    const middle = Number(svg.match(/<rect x="[\d.]+" y="([\d.]+)"/)![1]) + px(dimensions.ribbonHeight!) / 2;
    expect(tipX).toBeGreaterThan(0);
    expect(Math.abs(2 * (middle - tipY!) - px(dimensions[dimension]!))).toBeLessThan(0.05);
  });
});

/** Points along the curves of an SVG path that uses absolute M, L, Q and C commands */
function pathPoints(d: string): [number, number][] {
  const out: [number, number][] = [];
  let from: number[] = [];
  for (const [, command, args] of d.matchAll(/([MLQC])([^A-Z]*)/g)) {
    const numbers = (args!.match(/-?[\d.]+/g) ?? []).map(Number);
    const step = { M: 2, L: 2, Q: 4, C: 6 }[command as 'M'];
    for (let i = 0; i < numbers.length; i += step) {
      const points = command === 'M' ? numbers.slice(i, i + 2) : [...from, ...numbers.slice(i, i + step)];
      for (let t = 0; t <= 1; t += 0.05) {
        // De Casteljau: average neighboring points until one is left
        let left = points;
        while (left.length > 2) left = left.slice(2).map((v, j) => left[j]! * (1 - t) + v * t);
        out.push([left[0]!, left[1]!]);
      }
      from = numbers.slice(i + step - 2, i + step);
    }
  }
  return out;
}

// 32 CFR 578.61: "a bronze or silver twig of four oak leaves with three acorns on the stem",
// 5/16 inch long on a service ribbon. DA PAM 670-1, 22-11: stem to the wearer's right.
describe('oak leaf cluster', () => {
  const svg = renderSpec('rack/v1;br:us-army;tx:flat;army-arcom~olcb1');
  const [, cx, scale, drawing] = svg.match(/<g transform="translate\(([\d.]+) [\d.]+\) scale\(([\d.]+)\)">(.*)<\/g>/)!;
  const paths = [...drawing!.replace(/<g transform.*?<\/g>/g, '').matchAll(/<path d="([^"]+)" fill="([^"]+)"[^>]*stroke-width="([\d.]+)"/g)]
    .map(([, d, fill, stroke]) => ({ points: pathPoints(d!), closed: d!.endsWith('Z') && fill !== 'none', stroke: Number(stroke) }));
  const left = (path: (typeof paths)[number]) => Math.min(...path.points.map(p => p[0])) - path.stroke / 2;
  const right = (path: (typeof paths)[number]) => Math.max(...path.points.map(p => p[0])) + path.stroke / 2;

  it('has four leaves and three acorns', () => {
    expect(paths.filter(p => p.closed)).toHaveLength(4);
    expect(drawing!.match(/<ellipse/g)).toHaveLength(3);
  });

  it('is the specified length, and centered', () => {
    const [from, to] = [Math.min(...paths.map(left)), Math.max(...paths.map(right))].map(x => x * Number(scale));
    expect(Math.abs(to! - from! - px(dimensions.oakLeafCluster!))).toBeLessThan(0.5);
    expect(Math.abs(to! + from!)).toBeLessThan(0.5);
    expect(Number(cx)).toBeGreaterThan(0);
  });

  it("has its stem to the wearer's right", () => {
    const stem = paths.find(p => !p.closed && p.stroke > 1)!;
    expect(left(stem)).toBeLessThan(Math.min(...paths.filter(p => p.closed).map(left)));
  });
});

// Heights from DA PAM 670-1, 22-11
describe('hourglass and Good Conduct clasp', () => {
  /** Height of the first shape in the device, outline included */
  function height(spec: string, shape: RegExp): number {
    const svg = renderSpec(`rack/v1;br:us-army;tx:flat;${spec}`);
    const [, scale, y] = svg.match(new RegExp(`scale\\(([\\d.]+)\\)">${shape.source}`))!;
    return (2 * Math.abs(Number(y)) + 1) * Number(scale);
  }

  it('hourglass is the specified height', () => {
    const drawn = height('army-afrm~hgb', /<rect x="[-\d.]+" y="([-\d.]+)"/);
    expect(Math.abs(drawn - px(dimensions.hourglassHeight!))).toBeLessThan(0.05);
  });

  it('clasp bar fits the specified height', () => {
    const bar = height('army-gcm~kntb1', /<path d="M[-\d.]+,([-\d.]+)H/);
    const specified = px(dimensions.goodConductClaspHeight!);
    expect(bar).toBeLessThanOrEqual(specified);
    expect(bar).toBeGreaterThan(specified * 0.75);
  });

  it.each([1, 3, 5])('clasp has %i loops', count => {
    const strands = (n: number) => renderSpec(`rack/v1;br:us-army;army-gcm~kntb${n}`).match(/stroke-width="3.6"/g)!.length;
    expect(strands(count)).toBe(count);
  });
});
