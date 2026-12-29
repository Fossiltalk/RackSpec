import { describe, it, expect } from 'vitest';
import { ALL_RIBBONS, parse, renderSpec, serialize } from '../src/index.js';
import {
  DEVICE_CONTROLS, addDevice, controlOf, getFrame, getValue, removeDevice, setFrame, setPosition, setValue,
  // @ts-expect-error the Designer's own script has no type declarations
} from '../docs/designer-model.js';
import { EXAMPLES, REFERENCE_RACKS } from '../docs/samples.js';

const quiet = { onWarning() {} };

const RACKS = [
  ...[...EXAMPLES, ...REFERENCE_RACKS].map(rack => rack.spec),
  // Every header field, both blocks
  'rack/v1;br:uk;ut:mess;dm:top3;rw:4;ra:r;sp:2;tx:flat;wd:even;army-ph;army-puc,army-vua|army-muc',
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

  const list = (code: string) => decorations(code);
  const kind = (d: unknown) => { const c = controlOf(d); return c && [c.type, c.material, getValue(d, c)]; };

  it('has a line for every device, with its count or text', () => {
    expect(list('olc2.st.num:12.num3.vd.zz4.@f:gold').filter((d: any) => d.kind === 'device').map(kind)).toEqual([
      ['olc', 'b', 2], ['st', 'g', 1], ['num', undefined, '12'], ['num', undefined, '3'], ['vd', undefined, 1], undefined,
    ]);
  });

  it.each([
    // [start, line, value, result]
    ['num:3@l.stb1@c.num:4@r', 0, '5', 'num:5@l.stb1@c.num:4@r'],
    ['num:3@l.stb1@c.num:4@r', 2, '12', 'num:3@l.stb1@c.num:12@r'],
    ['num3.vd', 0, '4', 'num:4.vd'],
    ['olcb1.olcs1.olcb2@l', 2, 3, 'olcb1.olcs1.olcb3@l'],
    ['num:3', 0, '1.2~x', 'num:12x'],
    ['num:3', 0, '', 'num:3'],
    ['clsp:A', 0, 'A  B ', 'clsp:A B'],
    ['olcb2', 0, 0, 'olcb2'],
    ['olcb2', 0, '', 'olcb2'],
    ['olcb2', 0, 99, 'olcb10'],
  ])('%s with line %i set to %s is %s', (start, line, value, expected) => {
    expect(write(setValue(list(start), line, controlOf(list(start)[line]), value))).toBe(expected);
  });

  it.each([
    // [start, type, material, result]
    ['', 'olc', 'b', 'olcb1'],
    ['olc2.vd', 'olc', 'b', 'olc3.vd'],
    ['olcb1@l', 'olc', 'b', 'olcb1@l.olcb1'],
    ['olcb1', 'olc', 's', 'olcb1.olcs1'],
    ['vd', 'vd', undefined, 'vd'],
    ['vd@l', 'vd', undefined, 'vd@l.vd'],
    ['num:3', 'num', undefined, 'num:3.num:2'],
  ])('%s with another %s is %s', (start, type, material, expected) => {
    expect(write(addDevice(list(start), control(type, material)))).toBe(expected);
  });

  it('adds only devices that draw without a complaint', () => {
    for (const c of DEVICE_CONTROLS) {
      const warnings: string[] = [];
      renderSpec(`rack/v1;br:us-army;[$white=1]~${write(addDevice([], c))}`, { onWarning: w => warnings.push(w) });
      expect(warnings).toEqual([]);
    }
  });

  it('moves and removes one device, known or not', () => {
    expect(write(setPosition(list('olcb1.zz4.vd'), 1, 'r'))).toBe('olcb1.zz4@r.vd');
    expect(write(setPosition(list('olcb1@l.vd@c'), 0, ''))).toBe('olcb1.vd@c');
    expect(write(removeDevice(list('num:3.zz4.num:4'), 0))).toBe('zz4.num:4');
  });

  it('tells a frame that was turned off from one that was never set', () => {
    expect(getFrame(decorations('olcb1'))).toBe('default');
    expect(getFrame(decorations('@f:none'))).toBe('none');
    expect(write(setFrame(decorations('olcb1'), 'none'))).toBe('@f:none.olcb1');
    expect(write(setFrame(decorations('@f:gold.olcb1'), 'default'))).toBe('olcb1');
  });

});
