import { describe, it, expect } from 'vitest';
import { render } from '../src/index.js';
import type { Branch, Collection } from '../src/index.js';
import { run } from './encoding.js';

/**
 * Rules that a country sets in its file (SPEC.md §9.3 and 9.4). Each branch here has its own, and only the file
 * says so, which shows that the code knows the kind of rule and no country's version of it.
 */
const country = (branches: Record<string, Partial<Branch>>): Collection => ({
  format: 'rack-collection/v1',
  id: 'qq',
  name: 'Made up',
  branches: Object.fromEntries(Object.entries(branches).map(([code, rules]) => [code, { name: code, ...rules }])),
  ribbons: [
    ...['a', 'b', 'c', 'd', 'e', 'f', 'g', 'h', 'i', 'j', 'k', 'l'].map(letter =>
      ({ id: `qq-${letter}`, name: letter, branch: Object.keys(branches), stripes: '[$white=1]' })),
    { id: 'qq-a2', name: 'a again', branch: Object.keys(branches), aliasOf: 'qq-a' },
  ],
});
const precedence = 'abcdefghijkl'.split('').map(letter => `qq-${letter}`);

describe('rows beside the lapel', () => {
  const file = country({
    'qq-two': { precedence, rows: { short: 'bottom', lapel: [2] } },
    'qq-steps': { precedence, rows: { length: 4, lapel: [1, 2, 3] } },
    'qq-plain': { precedence },
  });
  const rows = (branch: string, n: number, header = {}) =>
    run({ branch, awards: precedence.slice(0, n), header }, [file]).main.map(row => row.length);

  it.each<[string, number, number[]]>([
    ['qq-two', 2, [2]],
    ['qq-two', 3, [2, 1]],
    ['qq-two', 6, [2, 3, 1]],
    ['qq-two', 8, [2, 3, 3]],
    ['qq-steps', 1, [1]],
    ['qq-steps', 5, [1, 1, 3]],
    ['qq-steps', 6, [1, 2, 3]],
    ['qq-steps', 11, [1, 1, 1, 4, 4]],
    ['qq-steps', 10, [1, 2, 3, 4]],
    ['qq-plain', 5, [2, 3]],
  ])('%s wears %i ribbons in rows of %j', (branch, n, expected) => {
    expect(rows(branch, n, { ra: 'tr' })).toEqual(expected);
  });

  it('are only for a rack that asks for them', () => {
    expect(rows('qq-two', 6)).toEqual([3, 3]);
    expect(rows('qq-steps', 6)).toEqual([2, 4]);
  });

  it('are the same when the rack is sorted or wrapped as it is drawn, and all go to the right', () => {
    const starts = (spec: string, options = {}) => {
      const svg = render(spec, { collections: [file], onWarning() {}, ...options });
      const all = [...svg.matchAll(/<rect x="([\d.]+)" y="(\d+)" width="([\d.]+)" height="\d+" fill="#FFFFFF"/g)];
      const byRow = Map.groupBy(all, m => Number(m[2]));
      return [...byRow.values()].map(row => ({ count: row.length, end: Math.max(...row.map(m => Number(m[1]) + Number(m[3]))) }));
    };
    const spec = `rack/v1;br:qq-steps;ra:tr;tx:flat;rw:4;${precedence.slice(0, 10).join(',')}`;
    for (const drawn of [starts(spec), starts(spec, { arrange: true })]) {
      expect(drawn.map(row => row.count)).toEqual([1, 2, 3, 4]);
      expect(new Set(drawn.map(row => row.end)).size).toBe(1);
    }
  });
});

describe('groups of awards', () => {
  const file = country({
    'qq-one': { groups: [{ name: 'Order', awards: ['qq-a', 'qq-b', 'qq-c'] }] },
    'qq-many': { groups: [{ name: 'Service', awards: ['qq-c', 'qq-a', 'qq-b'], most: 2 }, { name: 'Pair', awards: ['qq-d', 'qq-e'] }] },
    'qq-none': {},
  });
  const messages = (branch: string, letters: string) => {
    const found: string[] = [];
    const rack = `rack/v1;br:${branch};rw:10;${letters.split(' ').map(l => `qq-${l}`).join(',')}`;
    render(rack, { collections: [file], onWarning: (message, code) => { if (code === 'GROUP_LIMIT') found.push(message); } });
    return found;
  };

  it('warn about all but the highest', () => {
    expect(messages('qq-one', 'c a b')).toEqual(['Only the highest award of "Order" is worn for "br:qq-one", so "qq-b", "qq-c" should be left out.']);
    expect(messages('qq-one', 'b d')).toEqual([]);
  });

  it('can allow more than one, in an order of their own', () => {
    expect(messages('qq-many', 'a b')).toEqual([]);
    expect(messages('qq-many', 'a b c e d')).toEqual([
      'Only the 2 highest awards of "Service" are worn for "br:qq-many", so "qq-b" should be left out.',
      'Only the highest award of "Pair" is worn for "br:qq-many", so "qq-e" should be left out.',
    ]);
  });

  it('count a second code as the same award, and a repeat once', () => {
    expect(messages('qq-one', 'a2 b')).toHaveLength(1);
    expect(messages('qq-one', 'a a2 a')).toEqual([]);
  });

  it('belong to one branch, and look at both breasts', () => {
    expect(messages('qq-none', 'a b c')).toEqual([]);
    const codes: string[] = [];
    render('rack/v1;br:qq-one;qq-a;qq-b', { collections: [file], onWarning: (_, code) => codes.push(code) });
    expect(codes).toEqual(['GROUP_LIMIT']);
  });

  it('keep every award of a list, and warn once', () => {
    const list = { branch: 'qq-one', awards: ['qq-b', 'qq-a'] };
    const { main, warnings } = run(list, [file]);
    expect(main.flat()).toEqual(['qq-b', 'qq-a']);
    expect(warnings.filter(w => w === 'GROUP_LIMIT')).toHaveLength(1);
    const codes: string[] = [];
    render(list, { collections: [file], onWarning: (_, code) => codes.push(code) });
    expect(codes.filter(c => c === 'GROUP_LIMIT')).toHaveLength(1);
  });
});
