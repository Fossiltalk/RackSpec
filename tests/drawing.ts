import { expandCollection, renderSpec } from '../src/index.js';
import type { Collection, OfficialDesigns, OfficialRibbon } from '../src/index.js';
import { recordOf } from '../src/official.js';
import { readLength } from '../src/lengths.js';

type Point = [x: number, y: number];
interface Shape { fill: string; points: Point[] }

const PX = 96;
/** Far enough from the edge of a stripe that rounding cannot matter, in pixels */
const EDGE = 0.1;

/** The filled shapes of the first ribbon, from back to front, without its frame */
function shapesIn(svg: string): Shape[] {
  const group = svg.match(/<g[^>]*>([\s\S]*?)<\/g>/)![1]!;
  return [...group.matchAll(/<(rect|polygon)([^>]*)>/g)].flatMap(([, tag, attributes]) => {
    const read = (name: string) => attributes!.match(new RegExp(` ${name}="([^"]*)"`))?.[1] ?? '';
    const fill = read('fill');
    if (fill === 'none') return [];
    if (tag === 'polygon') return [{ fill, points: read('points').split(' ').map(p => p.split(',').map(Number) as Point) }];
    const [x, y, w, h] = ['x', 'y', 'width', 'height'].map(name => Number(read(name))) as [number, number, number, number];
    return [{ fill, points: [[x, y], [x + w, y], [x + w, y + h], [x, y + h]] as Point[] }];
  });
}

/** All shapes in a drawn ribbon are convex */
function covers({ points }: Shape, x: number, y: number): boolean {
  const sides = points.map(([ax, ay], i) => {
    const [bx, by] = points[(i + 1) % points.length]!;
    return (bx - ax) * (y - ay) - (by - ay) * (x - ax);
  });
  return sides.every(s => s >= 0) || sides.every(s => s <= 0);
}

/**
 * Reads the finished drawing of every ribbon and device back, and compares its size and its color at many
 * points with the official designs. It does not look at how the drawing was made.
 */
export function checkDrawing(written: Collection, official: OfficialDesigns): string[] {
  const file = expandCollection(written);
  const { dimensions, yarns, ribbons, devices = {}, branches = {} } = official;
  const length = (text: string) => readLength(`${text} ${dimensions.unit}`)! * PX;
  const colorOf = (yarn: string) => yarns[yarn]?.hex ?? yarns[yarn]?.accepted;
  const collections = file.id === 'us' ? [] : [file];
  const draw = (rack: string) => renderSpec(rack, { collections, onWarning() {} });
  const problems: string[] = [];

  for (const [id, record] of Object.entries(ribbons)) {
    const ribbon = file.ribbons.find(r => r.id === id);
    if (!ribbon || !record.stripes) continue;
    // Built-in devices would hide the stripes, and are compared as text by checkDesigns
    const shapes = shapesIn(draw(`rack/v1;br:${ribbon.branch[0]};tx:flat;rw:1;${id}`));
    const xs = shapes.flatMap(s => s.points.map(p => p[0]));
    const ys = shapes.flatMap(s => s.points.map(p => p[1]));
    const [left, top] = [Math.min(...xs), Math.min(...ys)];
    const [width, height] = [Math.max(...xs) - left, Math.max(...ys) - top];

    // A frame stands 3 pixels out to each side and 9 above and below, and is 6 wide
    const [wider, higher] = record.frame ? [-6, 6] : [0, 0];
    const expected = [length(record.width ?? dimensions.ribbonWidth) + wider, length(dimensions.ribbonHeight) + higher];
    if (Math.abs(width - expected[0]!) > 0.52 || Math.abs(height - expected[1]!) > 0.52) {
      problems.push(`${id}: is drawn ${width.toFixed(1)} by ${height.toFixed(1)} pixels, not ${expected.map(n => n.toFixed(1)).join(' by ')}.`);
      continue;
    }
    const wrong = wrongColor(shapes, record, [left, top, width, height], length, colorOf, expected[0]!);
    if (wrong) problems.push(`${id}: ${wrong}`);
  }

  for (const [type, record] of Object.entries(devices)) {
    if (!record.height || !file.devices?.[type]) continue;
    const branch = file.ribbons[0]!.branch[0];
    // On a ribbon that is high enough, a device has its full size
    const tall = structuredClone(file);
    tall.branches![branch!]!.ribbon = { height: '1 in', width: '3 in' };
    const svg = renderSpec(`rack/v1;br:${branch};tx:flat;[$white=1]~${type}`, { collections: [tall], onWarning() {} });
    const [, scale, w, h] = svg.match(/scale\(([\d.]+)\) translate\(-([\d.]+) -([\d.]+)\)/)?.map(Number) ?? [];
    const size = [2 * w! * scale!, 2 * h! * scale!];
    for (const [i, name] of (['width', 'height'] as const).entries()) {
      const text = record[name];
      if (text && !(Math.abs(size[i]! - length(text)) < 0.05)) problems.push(`${type}: is drawn ${size[i]} pixels in ${name}, not ${length(text).toFixed(2)}.`);
    }
  }

  for (const code of Object.keys(file.branches ?? {})) {
    const record = recordOf(branches, code);
    const [width, height] = [record?.ribbonWidth ?? dimensions.ribbonWidth, record?.ribbonHeight ?? dimensions.ribbonHeight].map(length) as [number, number];
    const blank = '[$white=1]';
    // From the top row down: where each row starts, and how many ribbons it has
    const rowsOf = (rack: string) => {
      const rows = new Map<number, number[]>();
      const ribbons = [...draw(`rack/v1;br:${code};tx:flat;${rack}`).matchAll(/<rect x="([\d.]+)" y="([\d.]+)" width="([\d.]+)" height="([\d.]+)" fill="#FFFFFF"/g)];
      for (const [, x, y, w, h] of ribbons.map(m => m.map(Number))) {
        if (Math.abs(w! - width) > 0.52 || Math.abs(h! - height) > 0.52) problems.push(`${code}: a ribbon is drawn ${w} by ${h} pixels.`);
        rows.set(y!, [...(rows.get(y!) ?? []), x!]);
      }
      return [...rows].sort(([a], [b]) => a - b).map(([, xs]) => xs);
    };

    const [upper, lower] = rowsOf(`rw:1;${blank}|${blank}`).map(xs => xs[0]!) as [number, number];
    const shift = record?.rowShift?.startsWith('-') ? -length(record.rowShift.slice(1)) : length(record?.rowShift ?? '0');
    // Positions are rounded to whole pixels
    if (Math.abs(upper - lower - shift) > 1.01) problems.push(`${code}: the upper row is drawn ${upper - lower} pixels to the side, not ${shift.toFixed(2)}.`);
    const short = rowsOf(`rw:2;${blank},${blank},${blank}`).map(xs => xs.length);
    const expected = record?.shortRow === 'bottom' ? [2, 1] : [1, 2];
    const gap = record?.ribbonGap ?? dimensions.ribbonGap;
    if (gap !== undefined) {
      const [first, second] = rowsOf(`rw:2;${blank},${blank}`)[0] as [number, number];
      if (Math.abs(second - first - width - length(gap)) > 1.01) problems.push(`${code}: the gap is drawn ${(second - first - width).toFixed(1)} pixels wide, not ${length(gap).toFixed(1)}.`);
    }
    const even = record?.evenWidth ?? dimensions.evenWidth;
    if (even !== undefined) {
      const drawn = Number(draw(`rack/v1;br:${code};tx:flat;rw:1;wd:even;${blank}`).match(/<rect [^>]*width="([\d.]+)" height="[\d.]+" fill="#FFFFFF"/)?.[1]);
      if (!(Math.abs(drawn - length(even)) < 0.52)) problems.push(`${code}: a ribbon in a rack of one width is drawn ${drawn} pixels wide, not ${length(even).toFixed(2)}.`);
    }
    const { lapel } = record ?? {};
    if (lapel) {
      const perRow = Math.max(4, ...lapel);
      const upper = rowsOf(`ra:tr;rw:${perRow};${Array(lapel.reduce((a, b) => a + b, perRow)).fill(blank).join()}`).map(xs => xs.length);
      if (upper.join() !== [...lapel, perRow].join()) problems.push(`${code}: rows of ${upper.join(', ')} are drawn beside the lapel, not ${[...lapel, perRow].join(', ')}.`);
    }
    if (short.join() !== expected.join()) problems.push(`${code}: rows of ${short.join(' and ')} are drawn, not ${expected.join(' and ')}.`);
  }
  return problems;
}

function wrongColor(
  shapes: Shape[], record: OfficialRibbon, [left, top, width, height]: [number, number, number, number],
  length: (text: string) => number, colorOf: (yarn: string) => string | undefined, ribbonWidth: number,
): string | undefined {
  const stripes = record.stripes!.map(([w, yarn]) => ({ size: length(w), color: colorOf(yarn) }));
  const total = stripes.reduce((sum, s) => sum + s.size, 0);
  const turn = ((record.orientation === 'horizontal' ? 90 : record.angle ?? 0) * Math.PI) / 180;
  const along = (x: number, y: number) => x * Math.cos(turn) + y * Math.sin(turn);
  const corners = [along(0, 0), along(width, 0), along(0, height), along(width, height)];
  const start = Math.min(...corners);
  // The drawing is rounded to whole pixels, so stripes keep their proportions to the drawn ribbon
  const run = record.repeat ? length(record.repeat) * (width / ribbonWidth) : Math.max(...corners) - start;

  const across = record.stars ? 0.02 : 0.5; // woven stars cover the middle
  for (const y of [height * across, height * 0.03, height * 0.97]) {
    for (let x = 0.25; x < width; x += 0.5) {
      const [px, py] = record.orientation === 'horizontal' ? [width / 2 * across, (x / width) * height] : [x, y];
      let at = (((along(px, py) - start) % run) / run) * total;
      const margin = ((EDGE + (record.repeat ? 0.5 : 0)) / run) * total;
      const stripe = stripes.find(s => (at -= s.size) < 0);
      if (!stripe || at > -margin || at + stripe.size < margin) continue;
      const drawn = shapes.findLast(s => covers(s, left + px, top + py))?.fill;
      if (drawn !== stripe.color) return `is ${drawn} at ${px.toFixed(1)}, ${py.toFixed(1)}, not ${stripe.color}.`;
    }
  }
  return undefined;
}
