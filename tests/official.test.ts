import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { describe, it, expect } from 'vitest';
import { checkCollection, checkDesigns } from '../src/index.js';
import type { Collection, OfficialDesigns } from '../src/index.js';

/**
 * Hard rules: every collection must match the official designs transcribed in the folder of the same
 * name in specifications/. Correct the collection, or, if the transcription is wrong, correct it
 * against the source it cites.
 */

const root = new URL('../', import.meta.url);
const read = (path: string) => JSON.parse(readFileSync(new URL(path, root), 'utf8'));
const ids = readdirSync(new URL('collections', root)).map(file => file.replace(/\.json$/, ''));

describe('every collection', () => {
  it('has official designs, and the other way round', () => {
    const folders = readdirSync(new URL('specifications', root), { withFileTypes: true }).filter(f => f.isDirectory());
    expect(folders.map(f => f.name).sort()).toEqual([...ids].sort());
  });

  it.each(ids)('%s matches its official designs', id => {
    const file = read(`collections/${id}.json`);
    expect(file.id).toBe(id);
    expect(checkCollection(file)).toEqual([]);
    const folder = `specifications/${id}`;
    for (const part of ['dimensions', 'yarns', 'ribbons']) expect(existsSync(new URL(`${folder}/${part}.json`, root))).toBe(true);
    expect(checkDesigns(file, {
      dimensions: read(`${folder}/dimensions.json`),
      yarns: read(`${folder}/yarns.json`),
      ribbons: read(`${folder}/ribbons.json`),
      ...(existsSync(new URL(`${folder}/precedence.json`, root)) && { precedence: read(`${folder}/precedence.json`) }),
    })).toEqual([]);
  });
});

/** A made-up country that measures in millimeters */
const collection = () => ({
  format: 'rack-collection/v1',
  id: 'ex',
  name: 'Example',
  ribbon: { width: '36 mm', height: '11 mm' },
  colors: { 'ex-sea': { hex: '#0B5563' } },
  branches: { ex: { name: 'Example', precedence: ['ex-a', ['ex-b', 'ex-c'], '*'] } } as Record<string, any>,
  ribbons: [
    { id: 'ex-a', name: 'A', branch: ['ex'], stripes: '[$ex-sea=125_$white=110_$ex-sea=125]', frame: 'gold' },
    { id: 'ex-b', name: 'B', branch: ['ex'], stripes: '[$white=1_$ex-sea=2]', angle: 45, repeat: '6 mm' },
    { id: 'ex-c', name: 'C', branch: ['ex'], stripes: '[$white=1_$ex-sea=1]', orientation: 'horizontal' },
    { id: 'ex-d', name: 'D', branch: ['ex'], stripes: '[$white=1]', width: '20 mm', stars: { color: '#0B5563', diameter: 22, at: [[0.5, 0.5]] } },
    { id: 'ex-e', name: 'E', branch: ['ex'], stripes: '[$white=1]' },
    { id: 'ex-f', name: 'F', branch: ['ex'], stripes: '[$white=1_$ex-sea=1]', angle: -30 },
    { id: 'ex-a2', name: 'A again', branch: ['ex'], aliasOf: 'ex-a' },
    { id: 'ex-a3', name: 'A, first class', branch: ['ex'], aliasOf: 'ex-a', devices: 'ros' },
  ] as Record<string, any>[],
});
const official = () => ({
  dimensions: { unit: 'mm', ribbonWidth: '36', ribbonHeight: '11' } as Record<string, string>,
  yarns: {
    blue: { name: 'Blue', palette: 'ex-sea', hex: '#0B5563' as string | null },
    white: { name: 'White', palette: 'white', hex: null as string | null },
  } as Record<string, { name: string; palette: string; hex: string | null }>,
  ribbons: {
    'ex-a': { status: 'official', source: 'S', frame: 'gold', stripes: [['12.5', 'blue'], ['11', 'white'], ['12.5', 'blue']] },
    'ex-b': { status: 'official', source: 'S', angle: 45, repeat: '6', stripes: [['2', 'white'], ['4', 'blue']] },
    'ex-c': { status: 'official', source: 'S', orientation: 'horizontal', stripes: [['5.5', 'white'], ['5.5', 'blue']] },
    'ex-d': { status: 'secondary', source: 'S', width: '20', stripes: [['20', 'white']], stars: { count: 1, diameter: '5', yarn: 'blue' } },
    'ex-e': { status: 'unsourced', reason: 'No source gives widths' },
    'ex-a3': { status: 'official', source: 'S', devices: 'ros' },
    'ex-f': { status: 'official', source: 'S', angle: -30, stripes: [['7', 'white'], ['7', 'blue']] },
  } as Record<string, any>,
  precedence: { ex: { source: 'S', order: ['ex-a', ['ex-b', 'ex-c'], '*'] } } as Record<string, any>,
});

const check = (c: unknown, o: unknown) => checkDesigns(c as Collection, o as OfficialDesigns);

describe('checkDesigns', () => {
  it('accepts a collection in millimeters that matches', () => {
    expect(checkCollection(collection())).toEqual([]);
    expect(check(collection(), official())).toEqual([]);
  });

  type Edit = (c: ReturnType<typeof collection>, o: ReturnType<typeof official>) => void;
  it.each<[string, Edit, string]>([
    ['another ribbon width', (_, o) => { o.dimensions.ribbonWidth = '35'; }, 'Ribbons are'],
    ['another ribbon height', c => { c.ribbon.height = '10 mm'; }, 'high'],
    ['a unit that does not exist', (_, o) => { o.dimensions.unit = 'cm'; }, 'not a length'],
    ['another color', c => { c.colors['ex-sea'].hex = '#0B5564'; }, 'Color blue'],
    ['a missing color', (_, o) => { o.yarns.blue!.palette = 'ex-sky'; }, 'no color "ex-sky"'],
    ['a ribbon without a record', (_, o) => { delete o.ribbons['ex-e']; }, 'ex-e: there is no official record'],
    ['a record without a ribbon', c => { c.ribbons = c.ribbons.filter(r => r.id !== 'ex-e'); }, 'ex-e: the collection has no such ribbon'],
    ['a record without a source', (_, o) => { delete o.ribbons['ex-a'].source; }, 'no source'],
    ['a record without stripes', (_, o) => { delete o.ribbons['ex-a'].stripes; }, 'no stripes'],
    ['an unsourced record without a reason', (_, o) => { delete o.ribbons['ex-e'].reason; }, 'reason'],
    ['an unsourced record with stripes', (_, o) => { o.ribbons['ex-e'].stripes = [['36', 'white']]; }, 'cannot have stripes'],
    ['stripes that do not add up', (_, o) => { o.ribbons['ex-a'].stripes[1][0] = '10'; }, 'add up'],
    ['a stripe 0.1 mm too wide', c => { c.ribbons[0]!.stripes = '[$ex-sea=126_$white=109_$ex-sea=125]'; }, 'stripe 1 is not 12.5 wide'],
    ['a stripe of another color', c => { c.ribbons[0]!.stripes = '[$ex-sea=125_$black=110_$ex-sea=125]'; }, 'stripe 2 is $black'],
    ['colors that look alike', (_, o) => { o.yarns.white!.palette = 'silver-white'; }, 'silver-white'],
    ['a missing stripe', c => { c.ribbons[0]!.stripes = '[$ex-sea=125_$white=235]'; }, '2 stripes, not 3'],
    ['another frame', c => { delete c.ribbons[0]!.frame; }, 'frame is none, not gold'],
    ['the opposite angle', c => { c.ribbons[1]!.angle = -45; }, 'angle is -45, not 45'],
    ['another repeat', c => { c.ribbons[1]!.repeat = '5 mm'; }, 'the repeat is not 6'],
    ['a repeat that is not official', c => { c.ribbons[5]!.repeat = '5 mm'; }, 'the repeat is not left out'],
    ['the wrong direction', c => { delete c.ribbons[2]!.orientation; }, 'the wrong way'],
    ['another width of one ribbon', c => { c.ribbons[3]!.width = '21 mm'; }, 'the width is not 20'],
    ['missing stars', c => { delete c.ribbons[3]!.stars; }, '0 woven stars, not 1'],
    ['larger stars', c => { c.ribbons[3]!.stars.diameter = 23; }, 'not 5 across'],
    ['stars of another color', c => { c.ribbons[3]!.stars.color = '$white'; }, 'woven stars are $white'],
    ['other devices', c => { c.ribbons[7]!.devices = 'ros2'; }, 'the devices are "ros2", not "ros"'],
    ['devices that are not official', c => { c.ribbons[0]!.devices = 'vd'; }, 'ex-a: the devices are "vd"'],
    ['devices without a record', (_, o) => { delete o.ribbons['ex-a3']; }, 'no official record of its devices'],
    ['a record of devices without a source', (_, o) => { delete o.ribbons['ex-a3'].source; }, 'ex-a3: the record has no source'],
    ['two awards the wrong way round', c => { c.branches.ex.precedence = [['ex-b', 'ex-c'], 'ex-a', '*']; }, 'place 1 in the order of precedence is ["ex-b","ex-c"]'],
    ['an award missing from the end', c => { c.branches.ex.precedence.pop(); }, 'place 3 in the order of precedence is undefined'],
    ['an extra award at the end', c => { c.branches.ex.precedence.push('ex-d'); }, 'place 4'],
    ['another award on the right breast', c => { c.branches.ex.rightBreast = ['ex-a']; }, 'right breast are not left out'],
    ['an award missing from the right breast', (_, o) => { o.precedence.ex.rightBreast = ['ex-a']; }, 'right breast are not ex-a'],
    ['an order without a record', (_, o) => { delete o.precedence.ex; }, 'no official record of its order'],
    ['a missing order', c => { delete c.branches.ex.precedence; }, 'the collection has no order'],
    ['an order without a source', (_, o) => { delete o.precedence.ex.source; }, 'has no source'],
  ])('finds %s', (_, edit, message) => {
    const [c, o] = [collection(), official()];
    edit(c, o);
    expect(check(c, o).join('\n')).toContain(message);
  });
});
