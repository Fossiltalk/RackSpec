import { readFileSync } from 'node:fs';
import { describe, it, expect } from 'vitest';
import { US, checkCollection, parse, renderSpec, serialize } from '../src/index.js';
import type { Collection } from '../src/index.js';

const SPEC = readFileSync(new URL('../SPEC.md', import.meta.url), 'utf8');

/** The example in SPEC.md. A new copy each time, because loaded collections are kept. */
function example(): Collection & Record<string, any> {
  return JSON.parse(SPEC.match(/```json\n([^]*?)```/)![1]!);
}

function draw(spec: string, collections: Collection[] = [example()]) {
  const warnings: string[] = [];
  const svg = renderSpec(spec, { collections, onWarning: (message, code) => warnings.push(`${code} ${message}`) });
  return { svg, warnings };
}

describe('the built-in collection', () => {
  it('has no mistakes', () => {
    expect(checkCollection(US)).toEqual([]);
    expect(checkCollection(JSON.parse(JSON.stringify(US)))).toEqual([]);
  });

  it('says where each design comes from, or why it cannot', () => {
    const records = JSON.parse(readFileSync(new URL('../specifications/us/ribbons.json', import.meta.url), 'utf8'));
    for (const ribbon of US.ribbons.filter(r => !r.aliasOf && records[r.id].status !== 'unsourced')) {
      expect(ribbon.source, ribbon.id).toBeTruthy();
    }
  });
});

describe('an added collection', () => {
  it('has no mistakes', () => {
    expect(checkCollection(example())).toEqual([]);
  });

  it('draws its ribbons and colors without warnings', () => {
    const { svg, warnings } = draw('rack/v1;br:ex-navy;tx:flat;ex-merit~stcb1,[$ex-sea=1],ex-navy-merit');
    expect(warnings).toEqual([]);
    expect(svg).toContain('aria-label="Example Medal of Merit"');
    expect(svg.match(/fill="#0B5563"/g)).toHaveLength(5);
  });

  it('chooses the device arrangement of its branches', () => {
    const sameSize = example();
    delete sameSize.ribbon;
    const place = (branch: string) => draw(`rack/v1;br:${branch};[$white=1]~stcb2.stcs1`, [sameSize]).svg;
    expect(place('ex-army')).toBe(place('us-army'));
    expect(place('ex-navy')).toBe(place('us-navy'));
    expect(place('ex-navy')).not.toBe(place('ex-army'));
  });

  it('can share a rack with US ribbons and another collection', () => {
    const other = JSON.parse(JSON.stringify(example()).replaceAll('ex-', 'zz-').replace('"ex"', '"zz"'));
    expect(draw('rack/v1;br:us-army;army-bsm,ex-merit,zz-merit', [example(), other]).warnings).toEqual([]);
  });

  it('is not needed to read a rack and write it back', () => {
    const spec = 'rack/v1;br:ex-navy;ut:service;rw:3;ra:c;ex-merit~stcb1,[$ex-sea=1]';
    expect(serialize(parse(spec, { onWarning() {} }))).toBe(spec);
    expect(serialize(parse(spec, { collections: [example()] }))).toBe(spec);
  });

  it('is missed with a warning', () => {
    const { warnings } = draw('rack/v1;br:ex-navy;ex-merit', []);
    expect(warnings.map(w => w.split(' ')[0])).toEqual(['UNKNOWN_BRANCH', 'UNKNOWN_RIBBON']);
  });

  it('gives suggestions for its codes', () => {
    expect(draw('rack/v1;br:ex-army;merit').warnings.join()).toContain('Did you mean "ex-merit"?');
  });

  it('can use its id as its only branch', () => {
    const one = { format: 'rack-collection/v1', id: 'ex', name: 'E', branches: { ex: { name: 'E' } }, ribbons: [] };
    expect(checkCollection(one)).toEqual([]);
  });
});

describe('mistakes in a collection', () => {
  const change = (edit: (c: ReturnType<typeof example>) => void) => {
    const file = example();
    edit(file);
    return file;
  };
  const ribbon = (extra: object) => change(c => Object.assign(c.ribbons[0]!, extra));
  const ATTACK = '"/><script>alert(1)</script>';

  it.each<[string, unknown, string]>([
    ['not an object', null, 'format'],
    ['another format', change(c => { c.format = 'x' as never; }), 'format'],
    ['an id with a hyphen', change(c => { c.id = 'e-x'; }), '"id"'],
    ['no name', change(c => { c.name = ''; }), '"name"'],
    ['a color without the prefix', change(c => { c.colors!['sea'] = { hex: '#000000' }; }), '"ex-"'],
    ['a color that is not hex', change(c => { c.colors!['ex-sea'] = { hex: ATTACK }; }), 'hex'],
    ['a branch without the prefix', change(c => { c.branches!['navy'] = { name: 'N' }; }), '"ex-"'],
    ['a branch of another collection', change(c => { c.branches!['us-navy'] = { name: 'N' }; }), '"ex-"'],
    ['a US ribbon code', ribbon({ id: 'army-bsm' }), '"ex-"'],
    ['a code with capitals', ribbon({ id: 'ex-Merit' }), 'a-z'],
    ['a ribbon listed twice', ribbon({ id: 'ex-navy-merit' }), 'twice'],
    ['a ribbon without a name', ribbon({ name: undefined }), '"name"'],
    ['an unknown branch', ribbon({ branch: ['ex-army', 'ex-air'] }), 'ex-air'],
    ['no stripes', ribbon({ stripes: undefined }), 'stripes'],
    ['malformed stripes', ribbon({ stripes: '[$white=1' }), 'stripes'],
    ['an unknown color', ribbon({ stripes: '[$ex-sky=1]' }), 'ex-sky'],
    ['markup as a color', ribbon({ stripes: `[${ATTACK}=1]` }), 'color'],
    ['malformed stars', ribbon({ stars: { color: '#FFFFFF', diameter: '7', at: [] } }), 'stars'],
    ['an alias of a missing ribbon', change(c => { c.ribbons[1]!.aliasOf = 'ex-nope'; }), 'ex-nope'],
    ['an alias of itself', change(c => { c.ribbons[1]!.aliasOf = 'ex-navy-merit'; }), 'own artwork'],
    ['an alias with its own stripes', change(c => { c.ribbons[1]!.stripes = '[$white=1]'; }), 'alias'],
    ['ribbons that are not objects', change(c => { c.ribbons = [null] as never; }), 'object'],
  ])('%s', (_, file, message) => {
    expect(checkCollection(file).join('\n')).toContain(message);
    expect(() => draw('rack/v1;br:us-army;army-bsm', [file as Collection])).toThrow(message);
  });

  it('lists every mistake at once', () => {
    const file = change(c => { c.name = ''; c.ribbons[0]!.stripes = '[$ex-sky=1]'; });
    expect(checkCollection(file).length).toBeGreaterThanOrEqual(2);
  });

  it.each<[string, Collection]>([
    ['a new property', change(c => { c.sizes = {}; })],
    ['a new ribbon property', ribbon({ pattern: 'x' })],
    ['a new device', ribbon({ authorizedDevices: ['mpl'] })],
    ['a new orientation', ribbon({ orientation: 'diagonal' })],
    ['a new device style', change(c => { (c.branches!['ex-army'] as any).deviceStyle = 'stacked'; })],
  ])('%s from a later version gives a warning', (_, file) => {
    expect(checkCollection(file)).toHaveLength(1);
    const { warnings } = draw('rack/v1;br:ex-navy;ex-merit', [file]);
    expect(warnings).toHaveLength(1);
    expect(warnings[0]).toContain('UNKNOWN_COLLECTION_PART');
  });

  it('refuses two collections with the same id', () => {
    expect(() => draw('rack/v1;br:us-army;army-bsm', [example(), example()])).toThrow('"ex"');
    const us = { format: 'rack-collection/v1' as const, id: 'us', name: 'X', ribbons: [] };
    expect(() => draw('rack/v1;br:us-army;army-bsm', [us])).toThrow('"us"');
  });
});
