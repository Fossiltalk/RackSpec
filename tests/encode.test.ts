import { readFileSync, readdirSync } from 'node:fs';
import { describe, it, expect } from 'vitest';
import { RackSpecParseError, US, encode, parse, render } from '../src/index.js';
import type { Award, AwardList, Collection } from '../src/index.js';

/**
 * The encoder (SPEC.md §9.5). The first part runs for every branch of every file in collections/, so a new
 * country is tested without writing anything here.
 */

const root = new URL('../', import.meta.url);
const read = (path: string) => readFileSync(new URL(path, root), 'utf8');
const example: Collection = JSON.parse(read('SPEC.md').match(/```json\n([^]*?)```/)![1]!);
const files: Collection[] = readdirSync(new URL('collections', root)).map(file => JSON.parse(read(`collections/${file}`)));

/** The same shuffles each time, so that a failure can be repeated */
function shuffled<T>(list: T[], seed: number): T[] {
  const out = [...list];
  let state = seed * 2654435761 + 1;
  for (let i = out.length - 1; i > 0; i--) {
    state = (Math.imul(state ^ (state >>> 15), 2246822519) + 0x9e3779b9) >>> 0;
    const j = state % (i + 1);
    [out[i], out[j]] = [out[j]!, out[i]!];
  }
  return out;
}

function run(list: AwardList, collections: Collection[]) {
  const warnings: string[] = [];
  const text = encode(list, { collections, onWarning: (_, code) => warnings.push(code) });
  const rack = parse(text, { collections, onWarning: (_, code) => warnings.push(`parse ${code}`) });
  const codes = (rows: typeof rack.leftRows = []) =>
    rows.map(row => row.map(({ ref }) => (ref.kind === 'slug' ? ref.id : 'stripes')));
  return { text, header: rack.header, main: codes(rack.leftRows), right: codes(rack.rightRows), warnings };
}

const cases = [...files, example].flatMap(file =>
  Object.keys(file.branches ?? {}).map(branch => ({ file, branch, name: `${branch}${file === example ? ' (example)' : ''}` })));

describe.each(cases)('$name', ({ file, branch }) => {
  const collections = file.id === US.id ? [] : [file];
  const { precedence, rightBreast = [], rows: { length = 3, short = 'top' } = {} } = file.branches![branch]!;
  const awards = file.ribbons.filter(r => r.branch.includes(branch));
  const ids = awards.map(r => r.id);
  const aliasOf = new Map(file.ribbons.map(r => [r.id, r.aliasOf]));

  // Worked out here from the file alone, and not with the code under test
  const places = new Map((precedence ?? []).flatMap((rank, i) => [rank].flat().map(id => [id, i] as const)));
  const last = places.get('*') ?? places.size + 1;
  const place = (id: string) => places.get(id) ?? places.get(aliasOf.get(id) ?? '') ?? last;
  const goesRight = (id: string) => rightBreast.includes(id) || rightBreast.includes(aliasOf.get(id) ?? '');

  const encodeAll = (list: Award[], header = {}) => run({ branch, awards: list, header }, collections);

  const checkRows = (rows: string[][], perRow: number) => {
    const lengths = rows.map(r => r.length);
    const total = lengths.reduce((a, b) => a + b, 0);
    const over = total % perRow;
    const full = Array(Math.floor(total / perRow)).fill(perRow);
    expect(lengths).toEqual(over === 0 ? full : short === 'top' ? [over, ...full] : [...full, over]);
  };

  it('has awards to encode', () => expect(ids.length).toBeGreaterThan(0));

  it('puts 25 shuffles of all its awards in the same order', () => {
    const inOrder = (rows: string[][]) => rows.flat().map(place);
    const expected = precedence && {
      main: ids.filter(id => !goesRight(id)).map(place).sort((a, b) => a - b),
      right: ids.filter(goesRight).map(place).sort((a, b) => a - b),
    };
    for (let seed = 1; seed <= 25; seed++) {
      const list = shuffled(ids, seed);
      const { main, right } = encodeAll(list);
      expect([...main, ...right].flat().sort()).toEqual([...ids].sort());
      if (expected) expect({ main: inOrder(main), right: inOrder(right) }).toEqual(expected);
      else expect([...main, ...right].flat()).toEqual(list);
    }
  });

  it('writes the same text for every shuffle of awards that rank apart', () => {
    if (!precedence) return;
    const apart = [...new Map(ids.map(id => [place(id), id])).values()];
    const texts = [...Array(10)].map((_, seed) => encodeAll(shuffled(apart, seed)).text);
    expect(new Set(texts).size).toBe(1);
  });

  it('fills its rows for any number of awards and any width', () => {
    const main = ids.filter(id => !goesRight(id));
    for (let n = 1; n <= Math.min(main.length, 3 * length + 1); n++) {
      const encoded = encodeAll(shuffled(main, n).slice(0, n));
      expect(encoded.header.rw).toBe(length);
      checkRows(encoded.main, length);
    }
    for (const rw of [1, 4, 10]) checkRows(encodeAll(main, { rw }).main, rw);
  });

  it('wears the right awards on the right breast', () => {
    const { main, right } = encodeAll(ids);
    expect(right.flat().every(goesRight)).toBe(true);
    expect(main.flat().some(goesRight)).toBe(false);
  });

  it('gives a rack that draws every award, in order, without warnings', () => {
    const warnings: string[] = [];
    const svg = render(encodeAll(shuffled(ids, 7)).text, { collections, onWarning: message => warnings.push(message) });
    expect(warnings).toEqual([]);
    expect(svg.match(/<g aria-label=/g)).toHaveLength(ids.length);
  });

  it('keeps foreign and unknown awards and stripes', () => {
    const foreign = file.id === US.id ? 'ex-merit' : 'army-bsm';
    const list = shuffled([...ids.slice(0, 4), foreign, 'x-unknown', '[$white=1]'], 3);
    const { main, right, warnings } = run({ branch, awards: list }, file.id === US.id ? [example] : [file]);
    expect([...main, ...right].flat()).toHaveLength(list.length);
    expect(warnings.filter(w => w === 'UNKNOWN_RIBBON')).toHaveLength(1);
    if (precedence) {
      const places = main.flat().map(place);
      expect(places).toEqual([...places].sort((a, b) => a - b));
    }
  });

  it('keeps an award that is given twice, with a warning', () => {
    const { main, right, warnings } = encodeAll([ids[0]!, ids.at(-1)!, ids[0]!]);
    expect([...main, ...right].flat().filter(id => id === ids[0])).toHaveLength(2);
    expect(warnings).toContain('DUPLICATE_AWARD');
  });

  it('keeps every award of a very long list, or refuses it', () => {
    let kept = 0;
    let refused = 0;
    for (const n of [50, 200, 400, 1000, 3000]) {
      const list = Array.from({ length: n }, (_, i) => ids[i % ids.length]!);
      try {
        const { text, main, right } = encodeAll(list);
        expect(text.length).toBeLessThanOrEqual(10_000);
        expect([...main, ...right].flat()).toHaveLength(n);
        kept++;
      } catch (e) {
        expect(e).toBeInstanceOf(RackSpecParseError);
        expect((e as RackSpecParseError).code).toBe('TOO_LONG');
        expect((e as Error).message).toContain(String(n));
        refused++;
      }
    }
    expect(kept).toBeGreaterThan(0);
    expect(refused).toBeGreaterThan(0);
  });
});

describe('the encoder', () => {
  const us = (awards: Award[], header = {}) => run({ branch: 'us-army', awards, header }, [example]);

  it('writes what the example in SPEC.md says', () => {
    const [, code, expected] = read('SPEC.md').match(/```js\n(encode\([^]*?\);)\n\/\/ (.*)\n```/)!;
    expect(new Function('encode', `return ${code}`)(encode)).toBe(expected);
  });

  it('writes the example in README.md without warnings', () => {
    const [list] = read('README.md').match(/\{ branch: 'us-army', awards: \[.*?\] \}/)!;
    expect(run(new Function(`return ${list}`)(), []).warnings).toEqual([]);
  });

  it('sorts a hand-checked Army list', () => {
    // DA PAM 670-1, 22-5. Two on top of rows of three, and the unit awards on the right.
    const { main, right } = us([
      'army-osr', 'army-muc', 'army-ndsm', 'army-aam', 'nato-medal', 'army-puc', 'army-gcm', 'army-ss', 'army-asr', 'army-ph',
    ]);
    expect(main).toEqual([['army-ss', 'army-ph'], ['army-aam', 'army-gcm', 'army-ndsm'], ['army-asr', 'army-osr', 'nato-medal']]);
    expect(right).toEqual([['army-puc', 'army-muc']]);
  });

  it('takes devices as text or as a list', () => {
    expect(us(['army-bsm~olcb1.vd']).text).toBe(us([{ ribbon: 'army-bsm', devices: ['olcb1', 'vd'] }]).text);
    expect(us([{ ribbon: 'army-bsm' }, { ribbon: 'army-ph', devices: [] }]).main).toEqual([['army-bsm', 'army-ph']]);
  });

  it('writes the other header fields', () => {
    expect(us(['army-bsm'], { ut: 'dress', ra: 'tr', rw: 4, tx: 'flat', sp: undefined }).text)
      .toBe('rack/v1;br:us-army;ut:dress;rw:4;ra:tr;tx:flat;army-bsm');
    expect(us(['army-bsm'], { ut: 'x;army-ph' }).warnings).toContain('INVALID_FIELD_VALUE');
    expect(us(['army-bsm'], { ut: 'x;army-ph' }).main).toEqual([['army-bsm']]);
  });

  it('knows two codes for one award, and the classes of an order apart', () => {
    expect(us(['army-bsm', 'bronze-star']).warnings).toEqual(['DUPLICATE_AWARD']);
    expect(run({ branch: 'ex-navy', awards: ['ex-merit', 'ex-navy-merit'] }, [example]).warnings).toContain('DUPLICATE_AWARD');
    expect(run({ branch: 'ex-navy', awards: ['ex-merit', 'ex-merit-1'] }, [example]).warnings).not.toContain('DUPLICATE_AWARD');
    expect(us(['x-a', 'x-a']).warnings).toEqual(['UNKNOWN_RIBBON', 'UNKNOWN_RIBBON', 'DUPLICATE_AWARD']);
  });

  it('keeps unit awards in the main rows when there is nothing else', () => {
    expect(us(['army-muc', 'army-puc'])).toMatchObject({ main: [['army-puc', 'army-muc']], right: [], warnings: ['DISPLAY'] });
  });

  it('works for a branch that no collection has', () => {
    expect(run({ branch: 'zz-army', awards: ['army-ph', 'army-bsm'] }, [])).toMatchObject({
      main: [['army-ph', 'army-bsm']], warnings: ['NO_PRECEDENCE'],
    });
  });

  it.each<[string, AwardList, string]>([
    ['no awards', { branch: 'us-army', awards: [] }, 'EMPTY_ROW_BLOCK'],
    ['no branch', { branch: '', awards: ['army-bsm'] }, 'MISSING_BR'],
    ['a branch with a separator', { branch: 'us-army;army-ph', awards: ['army-bsm'] }, 'MISSING_BR'],
    ['two awards in one', { branch: 'us-army', awards: ['army-bsm,army-ph'] }, 'INVALID_SLUG_CHARS'],
    ['a separator in a device', { branch: 'us-army', awards: [{ ribbon: 'army-bsm', devices: ['vd|army-ph'] }] }, 'INVALID_SLUG_CHARS'],
    ['an empty award', { branch: 'us-army', awards: [' '] }, 'INVALID_SLUG_CHARS'],
    ['devices without an award', { branch: 'us-army', awards: ['~vd'] }, 'INVALID_SLUG_CHARS'],
    ['a header field', { branch: 'us-army', awards: ['tx:flat'] }, 'INVALID_SLUG_CHARS'],
    ['an award that is not text', { branch: 'us-army', awards: [{} as Award] }, 'INVALID_SLUG_CHARS'],
    ['broken stripes', { branch: 'us-army', awards: ['[$white]'] }, 'INVALID_STRIPE'],
  ])('refuses %s', (_, list, code) => {
    expect(() => encode(list, { onWarning() {} })).toThrow(expect.objectContaining({ code }));
  });

  it('draws a list the same as its text, and warns once', () => {
    const list = { branch: 'us-army', awards: ['army-ph', 'army-bsm', 'x-nope', 'army-puc'] };
    const warnings: string[] = [];
    const svg = render(list, { onWarning: (_, code) => warnings.push(code) });
    expect(svg).toBe(render(encode(list, { onWarning() {} }), { onWarning() {} }));
    expect(warnings).toEqual(['UNKNOWN_RIBBON']);
  });

  it('gives the same rack as sorting an unsorted text when it is drawn', () => {
    const awards = ['army-ndsm', 'army-puc', 'army-ph', 'army-bsm~vd', 'army-gcm'];
    const text = `rack/v1;br:us-army;${awards.join(',')}`;
    expect(render(text, { arrange: true })).toBe(render({ branch: 'us-army', awards }));
  });
});
