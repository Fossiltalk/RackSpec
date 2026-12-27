import { readFileSync } from 'node:fs';
import { describe, it, expect } from 'vitest';
import { ALL_RIBBONS, parse, renderSpec, serialize } from '../src/index.js';
import {
  DEVICE_CONTROLS, getDevice, setDevice, getFrame, setFrame, getPosition, setPosition, unlistedDevices,
  // @ts-expect-error the Designer's own script has no type declarations
} from '../docs/designer-model.js';

const quiet = { onWarning() {} };

function pageSpecs(page: string): string[] {
  const html = readFileSync(new URL(`../docs/${page}`, import.meta.url), 'utf8');
  return [...html.matchAll(/rack\/v1;[^"'`<$]+(?=["'])/g)].map(m => m[0]);
}

const RACKS = [
  ...new Set(pageSpecs('index.html')),
  // Every header field, both blocks
  'rack/v1;br:uk;ut:mess;dm:top3;rw:4;ra:r;sp:2;tx:flat;army-ph;army-puc,army-vua|army-muc',
  // Every device form: letters, materials, counts, parameters, positions, unknown codes
  'rack/v1;br:us-army;army-bsm~vd.cd.rd.od.md,army-am~num:12@l.num3',
  'rack/v1;br:us-army;army-arcom~olc.olc2.olcb1@l.olcs1@r.vd@c,army-ndsm~stc.stcb2.stcs@l',
  'rack/v1;br:us-navy;navy-commendation~st.stg1.sts2.stb1,navy-e~hg.hgb2.hgs.hgg3',
  'rack/v1;br:us-army;army-gcm~knt2.kntb1.knts1.kntg1,nato-medal~clsp:ISAF.mid.ros.arr.mbr2.zz4@r',
  // Every frame choice, inline stripes with palette names and hex
  'rack/v1;br:us-army;army-puc~@f:none,army-vua~@f:silver.olcb1,army-ph~@f:gold',
  'rack/v1;br:us-army;[$scarlet=4_#FFFFFF=1_$navy-blue=4]~stcb1,army-ph',
  // A ribbon the registry does not know
  'rack/v1;br:us-army;not-a-ribbon~olcb1',
  `rack/v1;br:us-army;rw:4;${ALL_RIBBONS.map(r => r.id).join(',')}`,
];

describe('serialize', () => {
  it.each(RACKS)('%s survives a round trip', spec => {
    const rack = parse(spec, quiet);
    const written = serialize(rack);
    expect(parse(written, quiet)).toEqual(rack);
    expect(serialize(parse(written, quiet))).toBe(written);
    expect(renderSpec(written, quiet)).toBe(renderSpec(spec, quiet));
  });

  it('keeps palette names, so a corrected color reaches saved racks', () => {
    expect(serialize(parse('rack/v1;br:us-army;[$scarlet=4_#FFFFFF=1]'))).toContain('[$scarlet=4_#FFFFFF=1]');
  });

  it('leaves out an empty right breast', () => {
    expect(serialize(parse('rack/v1;br:us-army;army-ph'))).toBe('rack/v1;br:us-army;ut:service;rw:3;ra:c;army-ph');
  });

  it('parse reports dropped parts to onWarning', () => {
    const warnings: string[] = [];
    parse('rack/v1;br:us-army;zz:1;army-ph~!!', { onWarning: w => warnings.push(w) });
    expect(warnings).toHaveLength(2);
  });
});

describe('Designer device form', () => {
  const decorations = (code: string) => parse(`rack/v1;br:us-army;army-ph~${code}`, quiet).leftRows[0]![0]!.decorations;
  const write = (list: ReturnType<typeof decorations>) =>
    serialize({ ...parse('rack/v1;br:us-army;army-ph'), leftRows: [[{ ref: { kind: 'slug', id: 'x' }, decorations: list }]] })
      .split(';x')[1]!.replace('~', '');
  const control = (type: string, material?: string) =>
    DEVICE_CONTROLS.find((c: { type: string; material?: string }) => c.type === type && c.material === material);

  it('has a control for every device a ribbon lists', () => {
    const types = new Set(DEVICE_CONTROLS.map((c: { type: string }) => c.type));
    for (const type of ALL_RIBBONS.flatMap(r => r.authorizedDevices ?? [])) expect(types).toContain(type);
  });

  it.each([
    ['olc2', 'olc', 'b', 2],
    ['olc', 'olc', 'b', 1],
    ['olcb1.olcs2', 'olc', 's', 2],
    ['st', 'st', 'g', 1],
    ['num:12', 'num', undefined, '12'],
    ['vd', 'vd', undefined, true],
    ['vd', 'cd', undefined, false],
    ['olcs1', 'olc', 'b', 0],
  ])('reads %s', (code, type, material, expected) => {
    expect(getDevice(decorations(code), control(type, material))).toBe(expected);
  });

  it.each([
    // [start, type, material, value, result]
    ['', 'olc', 'b', 2, 'olcb2'],
    ['olcb1.vd', 'olc', 'b', 3, 'olcb3.vd'],
    ['olcb1.vd', 'olc', 'b', 0, 'vd'],
    ['zz4@r.vd.clsp:ISAF', 'vd', undefined, false, 'zz4@r.clsp:ISAF'],
    ['olcb1@l', 'olc', 'b', 2, 'olcb2@l'],
    ['olcb1@l', 'olc', 's', 1, 'olcb1@l.olcs1@l'],
    ['olcb1@l', 'vd', undefined, true, 'olcb1@l.vd'],
    ['', 'num', undefined, '1.2~x', 'num:12x'],
    ['num:3', 'num', undefined, '', ''],
    ['', 'olc', 'b', 99, 'olcb10'],
  ])('changing %s (%s %s to %s) gives %s', (start, type, material, value, expected) => {
    expect(write(setDevice(decorations(start), control(type, material), value))).toBe(expected);
  });

  it('tells a frame that was turned off from one that was never set', () => {
    expect(getFrame(decorations('olcb1'))).toBe('default');
    expect(getFrame(decorations('@f:none'))).toBe('none');
    expect(write(setFrame(decorations('olcb1'), 'none'))).toBe('@f:none.olcb1');
    expect(write(setFrame(decorations('@f:gold.olcb1'), 'default'))).toBe('olcb1');
  });

  it('moves clusters and stars, and leaves other devices where they are', () => {
    expect(getPosition(decorations('olcb1@l.vd'))).toBe('l');
    expect(getPosition(decorations('olcb1@l.olcs1'))).toBe('mixed');
    expect(write(setPosition(decorations('olcb1@l.vd@c'), 'r'))).toBe('olcb1@r.vd@c');
    expect(write(setPosition(decorations('olcb1@l.vd@c'), 'auto'))).toBe('olcb1.vd@c');
  });

  it('names the codes it has no control for', () => {
    expect(unlistedDevices(decorations('vd.zz4')).map((d: { typeCode: string }) => d.typeCode)).toEqual(['zz']);
  });
});
