import { it, expect } from 'vitest';
import { RackSpecParseError, US, encode, parse, render } from '../src/index.js';
import type { Award, AwardList, Collection } from '../src/index.js';
import { exampleCountry } from './countries.js';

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

/** Encodes a list, and reads the text back */
export function run(list: AwardList, collections: Collection[]) {
  const warnings: string[] = [];
  const text = encode(list, { collections, onWarning: (_, code) => warnings.push(code) });
  const rack = parse(text, { collections, onWarning: (_, code) => warnings.push(`parse ${code}`) });
  const codes = (rows: typeof rack.leftRows = []) =>
    rows.map(row => row.map(({ ref }) => (ref.kind === 'slug' ? ref.id : 'stripes')));
  return { text, header: rack.header, main: codes(rack.leftRows), right: codes(rack.rightRows), warnings };
}

/** What every branch of every country must do, whatever is in its file */
export function testBranch(file: Collection, branch: string): void {
  const collections = file.id === US.id ? [] : [file];
  const { precedence, rightBreast = [], groups = [], rows: { length = 3, short = 'top', lapel = [] } = {} } = { ...file.everyBranch, ...file.branches![branch]! };
  const awards = file.ribbons.filter(r => r.branch.includes(branch) || r.branch.includes('*'));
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

  it('keeps clear of the lapel in as few rows as it can', () => {
    const main = ids.filter(id => !goesRight(id));
    for (let n = 1; n <= main.length; n++) {
      const rows = encodeAll(main.slice(0, n), { ra: 'tr' }).main.map(row => row.length);
      const most = (i: number) => Math.min(length, lapel[i] ?? length);
      const room = (count: number) => Array.from({ length: count }, (_, i) => most(i)).reduce((a, b) => a + b, 0);
      expect(rows.reduce((a, b) => a + b, 0)).toBe(n);
      expect(rows.every((count, i) => count >= 1 && count <= most(i)), rows.join()).toBe(true);
      expect(room(rows.length - 1)).toBeLessThan(n);
    }
  });

  it('warns about a group only when more of it are worn than allowed', () => {
    for (const { awards, most = 1 } of groups) {
      const warned = (list: string[]) => encodeAll(list).warnings.filter(w => w === 'GROUP_LIMIT').length > 0;
      expect(warned(shuffled(awards, 5))).toBe(true);
      if (groups.length === 1) expect(warned(awards.slice(-most))).toBe(false);
    }
  });

  it('wears the right awards on the right breast', () => {
    const { main, right } = encodeAll(ids);
    expect(right.flat().every(goesRight)).toBe(true);
    expect(main.flat().some(goesRight)).toBe(false);
  });

  it('gives a rack that draws every award, in order, without warnings', () => {
    const warnings: string[] = [];
    const svg = render(encodeAll(shuffled(ids, 7)).text, { collections, onWarning: (_, code) => warnings.push(code) });
    expect(warnings.filter(code => code !== 'GROUP_LIMIT')).toEqual([]);
    expect(svg.match(/<g aria-label=/g)).toHaveLength(ids.length);
  });

  it('keeps foreign and unknown awards and stripes', () => {
    const foreign = file.id === US.id ? 'ex-merit' : 'army-bsm';
    const list = shuffled([...ids.slice(0, 4), foreign, 'x-unknown', '[$white=1]'], 3);
    const { main, right, warnings } = run({ branch, awards: list }, file.id === US.id ? [exampleCountry()] : [file]);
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
}
