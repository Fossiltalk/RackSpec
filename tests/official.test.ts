import { readdirSync } from 'node:fs';
import { describe, it, expect } from 'vitest';
import { checkCollection, checkDesigns } from '../src/index.js';
import type { Collection, OfficialDesigns } from '../src/index.js';
import { countryIds } from './countries.js';
import { checkDrawing } from './drawing.js';

/** The checks that tests/country/designs.test.ts makes for each country, tried on a made-up one */

it('every country file has official designs, and the other way round', () => {
  const folders = readdirSync(new URL('../specifications', import.meta.url), { withFileTypes: true }).filter(f => f.isDirectory());
  expect(folders.map(f => f.name).sort()).toEqual(countryIds().sort());
});

/** A made-up country that measures in millimeters */
const collection = () => ({
  format: 'rack-collection/v1',
  id: 'ex',
  name: 'Example',
  ribbon: { width: '36 mm', height: '11 mm', gap: '0 mm', evenWidth: '30 mm' },
  colors: { 'ex-sea': { hex: '#0B5563' } },
  devices: {
    'ex-swords': { name: 'Swords', height: '7 mm', box: [12, 7], layers: [{ path: 'M0,0L12,7' }, { path: 'M0,0L6,7', fill: '$ex-sea' }], materials: ['g', 's'], count: true, stack: 'below' },
  } as Record<string, any>,
  branches: { ex: { name: 'Example', deviceStyle: 'centered', rows: { short: 'bottom', shift: '-2 mm', edge: 'right', lapel: [1, 3] }, groups: [{ name: 'Abc', awards: ['ex-a', 'ex-b', 'ex-c'], most: 2 }], precedence: ['ex-a', ['ex-b', 'ex-c'], '*'] } } as Record<string, any>,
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
  dimensions: { unit: 'mm', ribbonWidth: '36', ribbonHeight: '11', ribbonGap: '0', evenWidth: '30' } as Record<string, string>,
  devices: { 'ex-swords': { status: 'official', source: 'S', height: '7', width: '12', materials: ['g', 's'], count: true, stack: 'below', colors: ['blue'] } } as Record<string, any>,
  branches: { ex: { source: 'S', deviceStyle: 'centered', rowLength: '3', shortRow: 'bottom', rowShift: '-2', edge: 'right', lapel: [1, 3], groups: [{ name: 'Abc', awards: ['ex-a', 'ex-b', 'ex-c'], most: 2 }] } } as Record<string, any>,
  yarns: {
    blue: { name: 'Blue', palette: 'ex-sea', hex: '#0B5563' as string | null },
    white: { name: 'White', palette: 'white', hex: null as string | null, accepted: '#FFFFFF' },
  } as Record<string, any>,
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
    expect(checkDrawing(collection() as Collection, official() as OfficialDesigns)).toEqual([]);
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
    ['a device of the wrong height', c => { c.devices['ex-swords'].height = '4 mm'; }, 'ex-swords: the height is 4, not 7'],
    ['a device of the wrong width', c => { c.devices['ex-swords'].box = [14, 7]; }, 'ex-swords: the width is 14, not 12'],
    ['a device without a record', (_, o) => { o.devices = {}; }, 'ex-swords: there is no official record'],
    ['a record without a device', c => { c.devices = {}; }, 'no such device'],
    ['a device without a source', (_, o) => { delete o.devices['ex-swords'].source; }, 'ex-swords: the record has no source'],
    ['a device without a height', (_, o) => { delete o.devices['ex-swords'].height; }, 'ex-swords: the record has no height'],
    ['a device size in the wrong file', (_, o) => { o.dimensions['ex-swords'] = '7'; }, 'belongs in "devices"'],
    ['a change to a color that is not published', (_, o) => { o.yarns.white.accepted = '#FAFAFA'; }, 'not #FAFAFA'],
    ['a color without any screen color', (_, o) => { delete o.yarns.white.accepted; }, 'needs a published "hex"'],
    ['a color without a record', c => { (c.colors as any)['ex-gold'] = { hex: '#00FF00' }; }, '"ex-gold": there is no record'],
    ['a row shift the wrong way', c => { c.branches.ex.rows.shift = '2 mm'; }, 'ex: rows are shifted 2, not -2'],
    ['a short row at the wrong end', c => { c.branches.ex.rows.short = 'top'; }, 'ex: the short row is at the top, not the bottom'],
    ['another row length', c => { c.branches.ex.rows.length = 4; }, 'ex: a row has 4 ribbons, not 3'],
    ['another ribbon size of a branch', c => { c.branches.ex.ribbon = { height: '10 mm' }; }, 'ex: the ribbon height is 10, not 11'],
    ['other rows beside the lapel', c => { c.branches.ex.rows.lapel = [1, 2]; }, 'the rows beside the lapel are 1, 2, not 1, 3'],
    ['another edge', c => { c.branches.ex.rows.edge = 'left'; }, 'full rows line up on the left, but the record says right'],
    ['a missing edge', c => { delete c.branches.ex.rows.edge; }, 'full rows are centered'],
    ['a missing record of the edge', (_, o) => { delete o.branches.ex.edge; }, 'the record says nothing about an edge'],
    ['another width for all ribbons', (_, o) => { o.dimensions.evenWidth = '31'; }, 'the one width for all ribbons is 30, not 31'],
    ['no width for all ribbons', c => { delete c.ribbon.evenWidth; }, 'the one width for all ribbons is left out, not 30'],
    ['a missing record of the width for all', (_, o) => { delete o.dimensions.evenWidth; }, 'the one width for all ribbons is 30, not left out'],
    ['a missing record of the lapel', (_, o) => { delete o.branches.ex.lapel; }, 'the rows beside the lapel are 1, 3, not left out'],
    ['a group with another limit', c => { c.branches.ex.groups[0].most = 1; }, 'no official record of the group 1 of ex-a, ex-b, ex-c'],
    ['a group in another order', c => { c.branches.ex.groups[0].awards.reverse(); }, 'no official record of the group 2 of ex-c'],
    ['a gap between ribbons', c => { c.ribbon.gap = '2 mm'; }, 'the gap between ribbons is 2, not 0'],
    ['a gap of one branch', c => { c.branches.ex.ribbon = { gap: '2 mm' }; }, 'ex: there is no official record of the gap'],
    ['a gap without a record', (_, o) => { delete o.dimensions.ribbonGap; }, 'no official record of the gap'],
    ['a part of a device in another color', c => { c.devices['ex-swords'].layers[1].fill = '#FF69B4'; }, 'ex-swords: a part is #FF69B4'],
    ['a color that no part of a device has', (_, o) => { o.devices['ex-swords'].colors.push('white'); }, 'ex-swords: no part has the color white'],
    ['another usual material', c => { c.devices['ex-swords'].materials.reverse(); }, 'ex-swords: the materials are s, g, not g, s'],
    ['a device worn in another place', c => { c.devices['ex-swords'].stack = 'above'; }, 'ex-swords: it is worn above other devices, not below them'],
    ['a device that lost its count', c => { delete c.devices['ex-swords'].count; }, 'ex-swords: a count does nothing, but its record has "count"'],
    ['a count without a record', (_, o) => { delete o.devices['ex-swords'].count; }, 'ex-swords: a count draws that many, but its record has no "count"'],
    ['a device worn beside others', c => { delete c.devices['ex-swords'].stack; }, 'it is worn beside other devices, not below'],
    ['a status that does not exist', (_, o) => { o.ribbons['ex-a'].status = 'guessed'; }, 'ex-a: the status "guessed" is not one of'],
    ['a measured record without a source', (_, o) => { o.ribbons['ex-a'] = { ...o.ribbons['ex-a'], status: 'measured', source: undefined }; }, 'ex-a: the record has no source'],
    ['an unsourced size without a reason', (_, o) => { Object.assign(o.dimensions, { unsourced: { ribbonHeight: '' } }); }, 'ribbonHeight: an unsourced size needs a reason'],
    ['an unsourced size that is not there', (_, o) => { Object.assign(o.dimensions, { unsourced: { ribbonHight: 'R' } }); }, 'there is no size "ribbonHight"'],
    ['another device style', c => { delete c.branches.ex.deviceStyle; }, 'ex: the device style is "row", not "centered"'],
    ['devices it may not carry', c => { c.ribbons[0]!.authorizedDevices = ['ex-swords']; }, 'ex-a: the devices it may carry are ex-swords, not left out'],
    ['devices missing from what it may carry', (_, o) => { o.ribbons['ex-e'].authorizedDevices = []; }, 'ex-e: the devices it may carry are left out, not none'],
    ['a second code that may carry others', c => { c.ribbons[6]!.authorizedDevices = ['vd']; }, 'ex-a2: there is no official record of its devices'],
    ['an unsourced branch without a reason', (_, o) => { o.branches.ex.status = 'unsourced'; }, 'ex: an unsourced record needs a reason'],
    ['a missing group', c => { delete c.branches.ex.groups; }, 'the collection has no group 2 of ex-a'],
    ['rows without a record', (_, o) => { o.branches = {}; }, 'ex: rows are shifted -2, not 0'],
    ['rows without a source', (_, o) => { delete o.branches.ex.source; }, 'ex: the record has no source'],
    ['a record of rows without a branch', (_, o) => { o.branches['ex-navy'] = { source: 'S' }; }, 'ex-navy: the collection has no such branch'],
    ['an order without a record', (_, o) => { delete o.precedence.ex; }, 'no official record of its order'],
    ['a missing order', c => { delete c.branches.ex.precedence; }, 'the collection has no order'],
    ['an order without a source', (_, o) => { delete o.precedence.ex.source; }, 'has no source'],
  ])('finds %s', (_, edit, message) => {
    const [c, o] = [collection(), official()];
    edit(c, o);
    expect(check(c, o).join('\n')).toContain(message);
  });
});

it('takes a record for every branch, as the collection can', () => {
  const [c, o] = [collection(), official()];
  const { name, ...shared } = c.branches.ex;
  const country = { ...c, everyBranch: shared, branches: { ex: { name }, 'ex-b': { name: 'B', rows: { length: 5 } } } } as unknown as Collection;
  country.ribbons.forEach(r => { r.branch = ['*']; });
  const records = {
    ...o,
    precedence: { '*': o.precedence.ex },
    branches: { '*': o.branches.ex, 'ex-b': { shortRow: 'top', rowShift: '0', edge: 'none', lapel: [], rowLength: 5 } },
  } as unknown as OfficialDesigns;
  expect([...checkDesigns(country, records), ...checkDrawing(country, records)]).toEqual([]);
  country.branches!['ex-b']!.precedence = ['ex-b'];
  records.branches!['ex-b']!.rowLength = 4;
  expect(checkDesigns(structuredClone(country), records)).toEqual([
    'ex-b: a row has 5 ribbons, not 4.', expect.stringContaining('ex-b: place 1 in the order of precedence'),
  ]);
});

describe('who wears an award', () => {
  const country = () => {
    const [c, o] = [collection(), official()];
    c.branches['ex-b'] = structuredClone(c.branches.ex);
    o.branches['ex-b'] = o.branches.ex;
    o.precedence['ex-b'] = o.precedence.ex;
    c.ribbons.forEach(r => { r.branch = ['*']; });
    Object.values(o.ribbons).forEach((r: any) => { r.branch = ['ex-b', 'ex']; });
    return [c, o] as const;
  };
  const check = ([c, o]: ReturnType<typeof country>) => checkDesigns(c as unknown as Collection, o as unknown as OfficialDesigns);

  it('is compared when the records say it', () => {
    expect(check(country())).toEqual([]);
    const wrong = country();
    wrong[0].ribbons[0]!.branch = ['ex'];
    expect(check(wrong)[0]).toBe('ex-a: it is worn by ex, not ex, ex-b.');
  });

  it('needs a record for every ribbon, and for a second code that others wear', () => {
    const missing = country();
    delete missing[1].ribbons['ex-b'].branch;
    missing[0].ribbons[6]!.branch = ['ex'];
    expect(check(missing)).toEqual(['ex-b', 'ex-a2'].map(id => `${id}: there is no official record of the branches that wear it.`));
    missing[1].ribbons['ex-b'].branch = ['*'];
    missing[1].ribbons['ex-a2'] = { status: 'official', source: 'S', branch: ['ex'] };
    expect(check(missing)).toEqual([]);
  });
});

it('leaves alone what the official side says nobody has compared', () => {
  const [c, o] = [collection(), official()];
  c.ribbons[0]!.authorizedDevices = ['ex-swords'];
  expect(checkDesigns(c as Collection, { ...o, unrecorded: { authorizedDevices: 'Not read yet' } } as OfficialDesigns)).toEqual([]);
});

/** Each change here is made to the official side, so that the drawing is what is wrong */
describe('checkDrawing', () => {
  it.each<[string, (o: ReturnType<typeof official>) => void, string]>([
    ['a stripe 0.4 mm out of place', o => { o.ribbons['ex-a'].stripes = [['12.9', 'blue'], ['10.6', 'white'], ['12.5', 'blue']]; }, 'ex-a: is #FFFFFF'],
    ['another color', o => { o.yarns.blue.hex = '#0B5564'; }, 'not #0B5564'],
    ['another accepted color', o => { o.yarns.white.accepted = '#FAFAFA'; }, 'not #FAFAFA'],
    ['the opposite angle', o => { o.ribbons['ex-b'].angle = -45; }, 'ex-b'],
    ['another repeat', o => { o.ribbons['ex-b'].repeat = '7'; }, 'ex-b'],
    ['stripes the other way', o => { delete o.ribbons['ex-c'].orientation; }, 'ex-c'],
    ['another width', o => { o.ribbons['ex-d'].width = '21'; }, 'ex-d: is drawn'],
    ['another gap', o => { o.dimensions.ribbonGap = '1'; }, 'ex: the gap is drawn'],
    ['another height', o => { o.dimensions.ribbonHeight = '10'; }, 'is drawn'],
    ['a frame', o => { delete o.ribbons['ex-a'].frame; }, 'ex-a: is drawn'],
    ['another width for all ribbons', o => { o.dimensions.evenWidth = '31'; }, 'in a rack of one width is drawn'],
    ['rows shifted the other way', o => { o.branches.ex.rowShift = '2'; }, 'ex: the upper row is drawn'],
    ['rows shifted by another length', o => { o.branches.ex.rowShift = '-2.5'; }, 'ex: the upper row is drawn'],
    ['other rows beside the lapel', o => { o.branches.ex.lapel = [2, 3]; }, 'are drawn beside the lapel, not 2, 3, 4'],
    ['a short row at the other end', o => { o.branches.ex.shortRow = 'top'; }, 'ex: rows of 2 and 1 are drawn'],
    ['a device of another height', o => { o.devices['ex-swords'].height = '4'; }, 'ex-swords: is drawn'],
    ['a device of another width', o => { o.devices['ex-swords'].width = '13'; }, 'ex-swords: is drawn'],
  ])('finds %s', (_, edit, message) => {
    const o = official();
    edit(o);
    expect(checkDrawing(collection() as Collection, o as OfficialDesigns).join('\n')).toContain(message);
  });
});
