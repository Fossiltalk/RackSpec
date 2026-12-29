import { readFileSync } from 'node:fs';
import { describe, it, expect } from 'vitest';
import { checkCollection, drawArtwork, parse, render, serialize } from '../src/index.js';
import type { Collection, RegistryEntry, RibbonArtwork } from '../src/index.js';
import { addCollections, getDefaultRegistry } from '../src/registry.js';
import { resolveLayout } from '../src/layout.js';
import { readLength } from '../src/lengths.js';

/** Slanted stripes, devices and ribbon sizes that a collection can add, and long rows */

const SPEC = readFileSync(new URL('../SPEC.md', import.meta.url), 'utf8');
const example = (): Record<string, any> => JSON.parse(SPEC.match(/```json\n([^]*?)```/)![1]!);
const changed = (edit: (c: Record<string, any>) => void) => {
  const file = example();
  edit(file);
  return file as Collection;
};

function draw(text: string, file = example() as Collection) {
  const warnings: string[] = [];
  const svg = render(text, { collections: [file], onWarning: (_, code) => warnings.push(code) });
  return { svg, warnings };
}
const layout = (text: string, file = example() as Collection) =>
  resolveLayout(parse(text, { collections: [file] }), addCollections(getDefaultRegistry(), [file])).left;

// ─── Reading pixels ───────────────────────────────────────────────────────────

type Shape = { fill: string; points: number[][] };
const shapes = (svg: string): Shape[] =>
  [...svg.matchAll(/<polygon points="([^"]+)" fill="([^"]+)"/g)].map(m => ({
    fill: m[2]!,
    points: m[1]!.split(' ').map(p => p.split(',').map(Number)),
  }));

/** The color on top at a point. The polygons are convex. */
function colorAt(all: Shape[], x: number, y: number): string | undefined {
  return all.findLast(({ points }) => {
    const sides = points.map(([ax, ay], i) => {
      const [bx, by] = points[(i + 1) % points.length]!;
      return (bx! - ax!) * (y - ay!) - (by! - ay!) * (x - ax!);
    });
    return sides.every(s => s >= 0) || sides.every(s => s <= 0);
  })?.fill;
}

const RED = '#FF0000';
const BLUE = '#0000FF';
const two = (extra: Partial<RibbonArtwork>): RibbonArtwork => ({ stripes: [{ color: RED, width: 1 }, { color: BLUE, width: 1 }], ...extra });

describe('slanted and repeating stripes', () => {
  it.each([30, 45, -45, 80, -80])('at %i degrees every point has the color that the angle gives it', angle => {
    const all = shapes(drawArtwork(two({ angle, repeat: 0.25 }), 10, 20, 100, 40));
    const radians = (angle * Math.PI) / 180;
    const along = (x: number, y: number) => x * Math.cos(radians) + y * Math.sin(radians);
    const start = Math.min(along(0, 0), along(100, 0), along(0, 40), along(100, 40));
    for (let x = 0.5; x < 100; x += 3) {
      for (let y = 0.5; y < 40; y += 3) {
        const at = (along(x, y) - start) % 25;
        if (Math.min(at, Math.abs(at - 12.5), 25 - at) < 0.05) continue; // on an edge
        expect(colorAt(all, 10 + x, 20 + y), `${x},${y}`).toBe(at < 12.5 ? RED : BLUE);
      }
    }
  });

  it('45 leans like / and -45 like \\', () => {
    const corners = (angle: number) => {
      const all = shapes(drawArtwork(two({ angle }), 0, 0, 100, 40));
      return [colorAt(all, 1, 1), colorAt(all, 99, 39), colorAt(all, 48, 1), colorAt(all, 48, 39)];
    };
    expect(corners(45)).toEqual([RED, BLUE, RED, BLUE]);
    expect(corners(-45)).toEqual([RED, BLUE, BLUE, RED]);
  });

  it('stays inside the ribbon', () => {
    for (const { points } of shapes(drawArtwork(two({ angle: 60, repeat: 0.1 }), 10, 20, 100, 40))) {
      for (const [x, y] of points) {
        expect(x! >= 10 && x! <= 110 && y! >= 20 && y! <= 60).toBe(true);
      }
    }
  });

  it('repeats straight stripes in both directions', () => {
    const across = shapes(drawArtwork(two({ repeat: 0.5 }), 0, 0, 100, 40));
    expect([10, 30, 60, 80].map(x => colorAt(across, x, 5))).toEqual([RED, BLUE, RED, BLUE]);
    const down = shapes(drawArtwork(two({ repeat: 0.2, orientation: 'horizontal' }), 0, 0, 100, 40));
    expect([5, 15, 25, 35].map(y => colorAt(down, 5, y))).toEqual([RED, BLUE, RED, BLUE]);
  });

  it.each([1e-9, -1, NaN, Infinity])('a repeat of %d cannot freeze the page', repeat => {
    expect(drawArtwork(two({ angle: 45, repeat }), 0, 0, 100, 40).length).toBeLessThan(50_000);
  });

  it('works for a single ribbon added through the registry', () => {
    const entry = { id: 'x-a', name: 'A', branch: ['us-army'], ...two({ angle: 45 }) } as RegistryEntry;
    expect(shapes(render('rack/v1;br:us-army;tx:flat;x-a', { registry: [entry] }))).toHaveLength(2);
  });
});

describe('devices that a collection adds', () => {
  const crowns = (svg: string) => svg.match(/<path d="M2,12L0,2[^>]*>/g) ?? [];

  it('are drawn in their material, as often as the count says', () => {
    const gold = draw('rack/v1;br:ex-navy;ex-merit~ex-crown');
    const silver = draw('rack/v1;br:ex-navy;ex-merit~ex-crowns3');
    expect([...gold.warnings, ...silver.warnings]).toEqual([]);
    expect(crowns(gold.svg)).toHaveLength(1);
    expect(crowns(silver.svg)).toHaveLength(3);
    expect(crowns(gold.svg)[0]).not.toBe(crowns(silver.svg)[0]);
    expect(draw('rack/v1;br:ex-navy;ex-merit~ex-crowng1').svg).toBe(gold.svg);
  });

  it('are drawn at their height', () => {
    const { svg } = draw('rack/v1;br:ex-navy;ex-merit~ex-crown');
    const scale = Number(svg.match(/scale\(([\d.]+)\) translate/)![1]);
    // The example is 6 mm high on a ribbon 10 mm high, against the usual 3/8 inch
    expect(12 * scale).toBeCloseTo((6 / 25.4) * 96, 1);
  });

  it('can be placed, and read and written back without the collection', () => {
    const text = 'rack/v1;br:ex-navy;ut:service;rw:3;ra:c;ex-merit~ex-crowns2@l.stcb1';
    expect(serialize(parse(text))).toBe(text);
    expect(serialize(parse(text, { collections: [example() as Collection] }))).toBe(text);
    // At the left quarter of 121 pixels
    expect(layout('rack/v1;br:ex-navy;ex-merit~ex-crown@l').ribbons[0]!.devices[0]!.cx).toBeCloseTo(30.25, 1);
  });

  it.each([
    ['ex-merit~ex-crownb', 'DEVICE_DETAIL'],
    ['ex-merit~ex-crown:5', 'DEVICE_DETAIL'],
    ['ex-merit~ex-crwn', 'UNKNOWN_DECORATION'],
    ['army-bsm~ex-crown', 'UNLISTED_DEVICE'],
  ])('%s gives %s', (ribbon, code) => {
    expect(draw(`rack/v1;br:ex-navy;${ribbon}`).warnings).toEqual([code]);
  });

  it('keep the limit on the number of devices', () => {
    const { svg, warnings } = draw('rack/v1;br:ex-navy;ex-merit~ex-crown99');
    expect(crowns(svg)).toHaveLength(10);
    expect(warnings).toEqual(['TOO_MANY_DEVICES']);
  });

  const crown = (extra: object) => changed(c => Object.assign(c.devices['ex-crown'], extra));
  it.each<[string, Collection, string]>([
    ['a code without the prefix', changed(c => { c.devices.crown = c.devices['ex-crown']; }), '"ex-"'],
    ['a code with a digit', changed(c => { c.devices['ex-crown2'] = c.devices['ex-crown']; }), 'only a-z'],
    ['a code that reads as another with a material', changed(c => { c.devices['ex-crowns'] = c.devices['ex-crown']; }), 'reads the same'],
    ['no name', crown({ name: undefined }), '"name"'],
    ['no box', crown({ box: undefined }), '"box"'],
    ['a box without a height', crown({ box: [10, 0] }), '"box"'],
    ['a very wide box', crown({ box: [100, 1] }), 'wide'],
    ['a height without a unit', crown({ height: '6' }), 'length'],
    ['a height in the wrong unit', crown({ height: '6 in' }), '"height"'],
    ['no layers', crown({ layers: [] }), '"layers"'],
    ['too many layers', crown({ layers: Array(11).fill({ path: 'M0,0' }) }), '"layers"'],
    ['markup in a path', crown({ layers: [{ path: 'M0,0"/><script>' }] }), '"path"'],
    ['a very long path', crown({ layers: [{ path: 'M0,0' + 'L1,1'.repeat(2000) }] }), '"path"'],
    ['markup as a fill', crown({ layers: [{ path: 'M0,0', fill: '"/><script>' }] }), 'color'],
    ['neither a fill nor a material', crown({ materials: undefined }), '"fill"'],
    ['an unknown material', crown({ materials: ['g', 'p'] }), '"materials"'],
  ])('%s is a mistake', (_, file, message) => {
    expect(checkCollection(file).join('\n')).toContain(message);
    expect(() => draw('rack/v1;br:ex-navy;ex-merit', file)).toThrow(message);
  });

  it('can have fixed colors', () => {
    const file = crown({ materials: undefined, layers: [{ path: 'M0,0H20V12Z', fill: '$ex-sea' }, { path: 'M1,1H9', fill: '$scarlet' }] });
    expect(checkCollection(file)).toEqual([]);
    expect(draw('rack/v1;br:ex-navy;ex-merit~ex-crown', file).svg).toContain('<path d="M0,0H20V12Z" fill="#0B5563"/>');
  });
});

describe('ribbon sizes', () => {
  const boxes = (text: string, file?: Collection) => layout(text, file).ribbons.map(r => [r.x, r.width, r.height]);

  it('come from the branch of the rack, for every ribbon on it', () => {
    // 32 mm is 121 pixels and 10 mm is 38
    expect(boxes('rack/v1;br:ex-navy;ex-merit,army-bsm,[$white=1]').map(b => b.slice(1))).toEqual([[121, 38], [121, 38], [121, 38]]);
    expect(boxes('rack/v1;br:us-army;ex-merit,army-bsm').map(b => b.slice(1))).toEqual([[132, 36], [132, 36]]);
  });

  it('can differ for one branch, and leave out what does not', () => {
    const file = changed(c => { c.branches['ex-navy'].ribbon = { width: '1 in' }; });
    expect(boxes('rack/v1;br:ex-navy;rw:1;ex-merit', file)).toEqual([[0, 96, 38]]);
    expect(boxes('rack/v1;br:ex-army;rw:1;ex-merit', file)).toEqual([[0, 121, 38]]);
  });

  it('include the space between ribbons', () => {
    const file = changed(c => { c.ribbon.gap = '0 mm'; });
    expect(boxes('rack/v1;br:ex-navy;ex-merit,ex-merit,ex-merit', file).map(b => b[0])).toEqual([0, 121, 242]);
  });

  it('scale devices down on low ribbons', () => {
    const at = (height: string) => layout('rack/v1;br:ex-navy;[$white=1]~stcb1', changed(c => { c.ribbon.height = height; })).ribbons[0]!.deviceScale;
    expect(at('3/16 in')).toBeCloseTo(0.5);
    expect(at('3/4 in')).toBe(1);
  });

  it('let one ribbon be narrower, on racks of its own country', () => {
    const file = changed(c => { c.ribbons[0].width = '16 mm'; });
    // 16 mm is 60 pixels. Full rows are 3 × 121 + 2 × 2 = 367 wide.
    expect(boxes('rack/v1;br:ex-navy;ra:l;army-bsm,ex-merit,army-bsm', file).map(b => b.slice(0, 2))).toEqual([[0, 121], [123, 60], [185, 121]]);
    expect(boxes('rack/v1;br:ex-navy;ra:r;army-bsm,ex-merit', file).map(b => b.slice(0, 2))).toEqual([[184, 121], [307, 60]]);
    expect(boxes('rack/v1;br:us-army;ex-merit', file)[0]![1]).toBe(132);
  });

  it.each([
    [{ width: '32' }, 'length'],
    [{ width: '32 cm' }, 'length'],
    [{ width: 32 }, 'length'],
    [{ width: '320 mm' }, '"width"'],
    [{ height: '1 mm' }, '"height"'],
    [{ gap: '1 in' }, '"gap"'],
  ])('%j is a mistake', (ribbon, message) => {
    expect(checkCollection(changed(c => { c.ribbon = ribbon; })).join()).toContain(message);
  });
});

describe('lengths', () => {
  it.each([['1 3/8 in', 1.375], ['3/8 in', 0.375], ['0.5 in', 0.5], ['25.4 mm', 1], ['0 mm', 0]])('%s', (text, inches) => {
    expect(readLength(text)).toBeCloseTo(inches, 10);
  });
  it.each(['', 'in', '1', '1in', '-1 in', '1/0 in', '1,5 mm', '1e3 mm', ' 1 in', 1, null])('%j is not one', text => {
    expect(readLength(text)).toBeNull();
  });
});

describe('patterns in a collection', () => {
  const flying = (extra: object) => changed(c => Object.assign(c.ribbons[3], extra));
  it.each([
    [{ angle: 90 }, '"angle"'],
    [{ angle: '45' }, '"angle"'],
    [{ orientation: 'horizontal' }, 'not both'],
    [{ repeat: '0 mm' }, '"repeat"'],
    [{ repeat: 6 }, '"repeat"'],
    [{ repeat: '0.6 mm', stripes: '[' + Array(30).fill('$white=1').join('_') + ']' }, 'too many'],
    [{ width: '1 mm' }, '"width"'],
  ])('%j is a mistake', (extra, message) => {
    expect(checkCollection(flying(extra)).join()).toContain(message);
  });

  it('an alias takes them, and cannot have its own', () => {
    const add = (extra: object) => changed(c => { c.ribbons.push({ id: 'ex-f2', name: 'F', branch: ['ex-navy'], aliasOf: 'ex-flying', ...extra }); });
    const artwork = (svg: string) => shapes(svg);
    expect(artwork(draw('rack/v1;br:ex-navy;ex-f2', add({})).svg)).toEqual(artwork(draw('rack/v1;br:ex-navy;ex-flying').svg));
    expect(checkCollection(add({ angle: 1 })).join()).toContain('alias');
  });

  it('repeat at the size given', () => {
    // 6 mm is 22.7 pixels: half of it, 11.3, for each stripe
    const file = flying({ angle: undefined });
    const starts = shapes(draw('rack/v1;br:ex-navy;tx:flat;rw:1;ex-flying', file).svg).map(s => Math.min(...s.points.map(p => p[0]!)));
    expect(starts[1]! - starts[0]!).toBeCloseTo((3 / 25.4) * 96, 0);
  });
});

describe('long rows', () => {
  it.each([1, 2, 5, 6, 10])('rw:%i', rw => {
    const row = (n: number) => Array(n).fill('army-bsm').join(',');
    const { ribbons } = layout(`rack/v1;br:us-army;rw:${rw};${row(rw)}`);
    expect(new Set(ribbons.map(r => r.y)).size).toBe(1);
    const wrapped = draw(`rack/v1;br:us-army;rw:${rw};${row(rw + 1)}`);
    expect(wrapped.warnings).toEqual(['ROW_TOO_LONG']);
  });
});

describe('clasps and rosettes', () => {
  it('show text in any language, with spaces', () => {
    const text = 'rack/v1;br:us-army;ut:service;rw:3;ra:c;[$white=1]~clsps:MONTE CASSINO ŁÓDŹ@c';
    expect(serialize(parse(text))).toBe(text);
    const { svg, warnings } = draw(text);
    expect(warnings).toEqual([]);
    expect(svg).toContain('>MONTE CASSINO ŁÓDŹ</text>');
  });

  it('shrink long text to fit', () => {
    const size = (text: string) => Number(draw(`rack/v1;br:us-army;[$white=1]~clsp:${text}`).svg.match(/font-size="([\d.]+)"/)![1]);
    expect(size('A'.repeat(60))).toBeLessThan(size('A'.repeat(20)));
    expect(size('A'.repeat(60)) * 60 * 0.7).toBeLessThanOrEqual(99);
  });

  it('come in several materials, and rosettes in numbers', () => {
    const rosettes = (code: string) => draw(`rack/v1;br:us-army;[$white=1]~${code}`).svg.match(/<circle/g)!.length / 2;
    expect([rosettes('ros'), rosettes('ross1'), rosettes('rosb3')]).toEqual([1, 1, 3]);
  });
});

describe('devices built into an award', () => {
  const devices = (ribbon: string, file?: Collection) =>
    layout(`rack/v1;br:ex-army;${ribbon}`, file).ribbons[0]!.devices.map(d => d.typeCode + (d.material ?? ''));

  it('tell the classes of one award apart', () => {
    const file = changed(c => {
      const { ribbons } = c;
      ribbons.push({ ...ribbons[2], id: 'ex-merit-2', devices: 'ex-crowns' }, { ...ribbons[2], id: 'ex-merit-3', devices: '' });
    });
    expect(checkCollection(file)).toEqual([]);
    const pictures = ['ex-merit-1', 'ex-merit-2', 'ex-merit-3'].map(id => draw(`rack/v1;br:ex-army;${id}`, file).svg);
    expect(new Set(pictures).size).toBe(3);
  });

  it('come before those of the rack, and are not written into it', () => {
    expect(devices('ex-merit-1')).toEqual(['ex-crown']);
    expect(devices('ex-merit-1~stcb1')).toEqual(['ex-crown', 'stcb']);
    const text = 'rack/v1;br:ex-army;ut:service;rw:3;ra:c;ex-merit-1~stcb1';
    expect(serialize(parse(text, { collections: [example() as Collection] }))).toBe(text);
  });

  it('pass to a second code unless it sets its own', () => {
    const file = (extra: object) => changed(c => {
      c.ribbons[0].devices = 'vd';
      c.ribbons[2] = { ...c.ribbons[2], devices: undefined, ...extra };
    });
    expect(devices('ex-merit-1', file({}))).toEqual(['vd']);
    expect(devices('ex-merit-1', file({ devices: 'ros' }))).toEqual(['ros']);
    expect(devices('ex-merit-1', file({ devices: '' }))).toEqual([]);
  });

  it('give no warning when the ribbon lists others', () => {
    const file = changed(c => { c.ribbons[2].authorizedDevices = ['stc']; });
    expect(draw('rack/v1;br:ex-army;ex-merit-1~stcb1', file).warnings).toEqual([]);
  });

  it('count toward the limit', () => {
    const file = changed(c => { c.ribbons[2].devices = 'stcb10.stcs10'; });
    expect(draw('rack/v1;br:ex-army;ex-merit-1~stcb5', file).warnings).toContain('TOO_MANY_DEVICES');
  });

  it.each([
    [7, 'text'],
    ['@f:gold', 'frame'],
    ['ros.<b>', 'cannot be read'],
    ['ex-crwn', 'not known'],
  ])('%j is reported', (text, message) => {
    expect(checkCollection(changed(c => { c.ribbons[2].devices = text; })).join()).toContain(message);
  });
});

describe('where rows sit', () => {
  const xs = (text: string, file?: Collection) => layout(text, file).ribbons.map(r => r.x);
  const W = '[$white=1]';
  const rack = `${W}|${W},${W}|${W},${W},${W}|${W}`;

  it('ra:tr puts only the top row on the right', () => {
    // Three ribbons are 400 pixels wide, so one has 268 to spare and two have 134
    expect(xs(`rack/v1;br:us-army;ra:tr;${rack}`)).toEqual([268, 67, 201, 0, 134, 268, 134]);
  });

  it.each([
    ['2 mm', [23, 15, 8, 0]],
    ['-2 mm', [0, 8, 15, 23]],
  ])('a shift of %s moves each row from the one below it', (shift, steps) => {
    // 2 mm is 7.56 pixels
    const file = changed(c => { c.branches['ex-army'].rows.shift = shift; });
    const full = `${W},${W},${W}`;
    const shifted = `rack/v1;br:ex-army;${[full, full, full, full].join('|')}`;
    expect(xs(shifted, file).filter((_, i) => i % 3 === 0)).toEqual(steps);
    expect(layout(shifted, file).totalWidth).toBe(367 + 23);
  });

  it('aligns before it shifts, and leaves the right breast straight', () => {
    const both = resolveLayout(
      parse(`rack/v1;br:ex-army;ra:r;${W}|${W},${W},${W};${W}|${W}`),
      addCollections(getDefaultRegistry(), [example() as Collection]),
    );
    expect(both.left.ribbons.map(r => r.x)).toEqual([246 + 8, 0, 123, 246]);
    expect(new Set(both.right!.ribbons.map(r => r.x)).size).toBe(1);
    expect(both.right!.ribbons[0]!.x).toBeGreaterThanOrEqual(both.left.totalWidth);
  });

  it.each([['2', 'length'], ['20 mm', '"shift"'], [2, 'length'], ['--2 mm', 'length']])('a shift of %j is a mistake', (shift, message) => {
    expect(checkCollection(changed(c => { c.branches['ex-army'].rows = { shift }; })).join()).toContain(message);
  });
});
