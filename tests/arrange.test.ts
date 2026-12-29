import { readFileSync } from 'node:fs';
import { describe, it, expect } from 'vitest';
import { ALL_RIBBONS, US, arrange, checkCollection, parse, render, serialize } from '../src/index.js';
import type { Collection } from '../src/index.js';
import { EXAMPLES, REFERENCE_RACKS } from '../docs/samples.js';

/** Order of precedence and full rows: SPEC.md §9.4 */

const SPEC = readFileSync(new URL('../SPEC.md', import.meta.url), 'utf8');
const example = (): Record<string, any> => JSON.parse(SPEC.match(/```json\n([^]*?)```/)![1]!);
const EX = example() as Collection;

/** The rows of a rack once it is arranged, as ribbon codes */
function rows(text: string, collections = [EX]) {
  const warnings: string[] = [];
  const rack = arrange(parse(text, { collections }), { collections, onWarning: (_, code) => warnings.push(code) });
  const ids = (block: typeof rack.leftRows = []) =>
    block.map(row => row.map(({ ref }) => (ref.kind === 'slug' ? ref.id : 'stripes')).join(' '));
  return { left: ids(rack.leftRows), right: ids(rack.rightRows), warnings };
}

/** Every order of a list is too many, so this takes steps through it that visit each place once */
const shuffles = (list: string[]) =>
  [1, 3, 5, 7, 11].filter(step => list.length % step !== 0 || step === 1)
    .flatMap(step => [0, 2].map(from => list.map((_, i) => list[(from + i * step) % list.length]!)))
    .concat([[...list].reverse()]);

describe('order of precedence', () => {
  const ARMY = [
    'army-moh', 'army-dsc', 'army-ss', 'army-lom', 'army-sm', 'army-bsm', 'army-ph', 'army-msm', 'army-arcom', 'army-aam',
    'army-gcm', 'army-ndsm', 'iraq-campaign', 'army-gwots', 'army-afrm', 'army-asr', 'nato-medal',
  ];
  it('sorts shuffled US Army awards', () => {
    for (const list of shuffles(ARMY)) {
      expect(rows(`rack/v1;br:us-army;${list.join(',')}`).left.join(' ').split(' ')).toEqual(ARMY);
    }
  });

  const OTHERS = ['ex-merit-1', 'ex-flying', 'ex-merit', 'army-bsm'];
  it("sorts another country's shuffled awards, with a class of one award between others and foreign awards last", () => {
    for (const list of shuffles(OTHERS)) {
      expect(rows(`rack/v1;br:ex-army;${list.join(',')}`).left.join(' ').split(' ')).toEqual(OTHERS);
    }
  });

  it('keeps the order of awards that rank equally', () => {
    expect(rows('rack/v1;br:ex-army;ex-merit,ex-navy-merit').left).toEqual(['ex-merit ex-navy-merit']);
    expect(rows('rack/v1;br:ex-army;ex-navy-merit,ex-merit').left).toEqual(['ex-navy-merit ex-merit']);
  });

  it('puts awards that are not listed at "*", or last without it', () => {
    const text = 'rack/v1;br:ex-army;army-ph,ex-merit,[$white=1],x-nope,ex-flying';
    expect(rows(text).left.join(' ')).toBe('ex-flying ex-merit army-ph stripes x-nope');
    const at = (precedence: string[]) => {
      const file = example();
      file.branches['ex-army'].precedence = precedence;
      return rows(text, [file as Collection]).left.join(' ');
    };
    expect(at(['ex-flying', '*', 'ex-merit'])).toBe('ex-flying army-ph stripes x-nope ex-merit');
    expect(at(['ex-flying', 'ex-merit'])).toBe('ex-flying ex-merit army-ph stripes x-nope');
  });

  it('ranks every US ribbon for the Army', () => {
    const listed = new Set((US.branches!['us-army']!.precedence ?? []).flat());
    expect(ALL_RIBBONS.filter(r => !listed.has(r.id) && !listed.has(r.aliasOf ?? '')).map(r => r.id)).toEqual([]);
  });

  it('leaves the sample racks in the order they were written', () => {
    for (const { spec } of [...EXAMPLES, ...REFERENCE_RACKS]) {
      const rack = parse(spec);
      expect(arrange(rack, { onWarning() {} }).leftRows.flat(), spec).toEqual(rack.leftRows.flat());
    }
  });
});

describe('rows', () => {
  it('fills the same list the way each army wears it', () => {
    const list = Array(5).fill('army-bsm').join(',');
    const lengths = (br: string) => rows(`rack/v1;br:${br};${list}`).left.map(row => row.split(' ').length);
    expect(lengths('us-army')).toEqual([2, 3]);
    expect(lengths('ex-army')).toEqual([3, 2]);
  });

  it('a row that is too long is wrapped the same way when it is drawn', () => {
    const list = Array(5).fill('army-bsm').join(',');
    const drawn = (br: string) =>
      render(`rack/v1;br:${br};tx:flat;${list}`, { collections: [EX], onWarning() {} });
    const written = (br: string, text: string) => render(`rack/v1;br:${br};tx:flat;${text}`, { collections: [EX] });
    expect(drawn('us-army')).toBe(written('us-army', 'army-bsm,army-bsm|army-bsm,army-bsm,army-bsm'));
    expect(drawn('ex-army')).toBe(written('ex-army', 'army-bsm,army-bsm,army-bsm|army-bsm,army-bsm'));
  });

  it('uses the width in the rack, and fills full rows exactly', () => {
    expect(rows('rack/v1;br:us-army;rw:4;army-bsm|army-ph|army-msm|army-arcom').left).toEqual(['army-bsm army-ph army-msm army-arcom']);
  });
});

describe('arranging', () => {
  it('keeps devices, the header and unknown parts, and the blocks apart', () => {
    const text = 'rack/v1;br:us-army;ut:dress;rw:3;ra:tr;zz:1;army-ph~zz1,army-bsm~olcb1.vd;army-muc,army-puc~@f:none';
    expect(serialize(arrange(parse(text, { onWarning() {} })))).toBe(
      'rack/v1;br:us-army;ut:dress;rw:3;ra:tr;zz:1;army-bsm~olcb1.vd,army-ph~zz1;army-puc~@f:none,army-muc',
    );
  });

  it('gives the same ribbon objects, and does not change the rack', () => {
    const rack = parse('rack/v1;br:us-army;army-ph,army-bsm');
    const before = structuredClone(rack);
    expect(arrange(rack).leftRows[0]![0]).toBe(rack.leftRows[0]![1]);
    expect(rack).toEqual(before);
  });

  it('leaves a rack as written when its branch has no order', () => {
    expect(rows('rack/v1;br:us-navy;navy-msm|navy-cross')).toEqual({
      left: ['navy-msm', 'navy-cross'], right: [], warnings: ['NO_PRECEDENCE'],
    });
    expect(rows('rack/v1;br:us-nvy;army-ph,army-bsm').warnings).toEqual(['NO_PRECEDENCE']);
  });
});

describe('drawing', () => {
  const draw = (text: string, options = {}) => {
    const warnings: string[] = [];
    return { svg: render(text, { ...options, onWarning: (_, code) => warnings.push(code) }), warnings };
  };
  const WRONG = 'rack/v1;br:us-army;army-ph,army-bsm';
  const RIGHT = 'rack/v1;br:us-army;army-bsm,army-ph';

  it('follows the text by default, and says when it is out of order', () => {
    expect(draw(WRONG).warnings).toEqual(['OUT_OF_ORDER']);
    expect(draw(WRONG).svg).not.toBe(draw(RIGHT).svg);
    expect(draw(RIGHT).warnings).toEqual([]);
  });

  it('puts the rack in order when asked to', () => {
    expect(draw(WRONG, { arrange: true })).toEqual(draw(RIGHT));
  });

  it('shows the three senior ribbons in top3 when it sorts', () => {
    const top = (rest: string, options = {}) => draw(`rack/v1;br:us-army;${rest}`, options).svg;
    expect(top('dm:top3;army-asr,army-gcm,army-ph|army-bsm', { arrange: true })).toBe(top('army-bsm,army-ph,army-gcm'));
  });

  it('says nothing about awards that are not listed, or a branch without an order', () => {
    expect(draw('rack/v1;br:us-army;army-asr,[$white=1]').warnings).toEqual([]);
    expect(draw('rack/v1;br:us-navy;navy-msm,navy-cross').warnings).toEqual([]);
    expect(draw('rack/v1;br:us-navy;navy-msm,navy-cross', { arrange: true }).warnings).toEqual(['NO_PRECEDENCE']);
  });
});

describe('mistakes', () => {
  const branch = (extra: object) => {
    const file = example();
    Object.assign(file.branches['ex-army'], extra);
    return checkCollection(file).join('\n');
  };
  it.each([
    [{ precedence: 'ex-merit' }, 'must be a list'],
    [{ precedence: [['ex-merit', 1]] }, 'must be a list'],
    [{ precedence: ['ex-nope'] }, 'no ribbon "ex-nope"'],
    [{ precedence: ['army-bsm'] }, 'no ribbon "army-bsm"'],
    [{ precedence: ['ex-merit', ['ex-merit']] }, '"ex-merit" twice'],
    [{ precedence: ['*', '*'] }, 'twice'],
    [{ rows: { length: 0 } }, '"length"'],
    [{ rows: { length: '3' } }, '"length"'],
    [{ rows: { short: 'left' } }, 'short "left" is not known'],
    [{ rows: [] }, 'must be an object'],
    [{ rows: { lapel: 2 } }, '"lapel" must be'],
    [{ rows: { lapel: [0] } }, '"lapel" must be'],
    [{ rows: { lapel: [11] } }, '"lapel" must be'],
    [{ groups: {} }, '"groups" must be a list'],
    [{ groups: [{ awards: ['ex-merit', 'ex-merit-1'] }] }, 'needs a "name"'],
    [{ groups: [{ name: 'G', awards: ['ex-merit', 'ex-none'] }] }, 'there is no ribbon "ex-none"'],
    [{ groups: [{ name: 'G', awards: ['ex-merit', 'ex-merit'] }] }, 'has an award twice'],
    [{ groups: [{ name: 'G', awards: ['ex-merit', 'ex-merit-1'], most: 2 }] }, '"most" must be'],
    [{ groups: [{ name: 'G', awards: ['ex-merit', 'ex-merit-1'], least: 1 }] }, '"least" is not known'],
  ])('%j', (extra, message) => {
    expect(branch(extra)).toContain(message);
  });
});
