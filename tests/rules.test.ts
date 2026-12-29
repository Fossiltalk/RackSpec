import { describe, it, expect } from 'vitest';
import { checkCollection, encode, expandCollection, render } from '../src/index.js';
import type { Branch, Collection, CollectionDevice, DeviceStack } from '../src/index.js';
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

describe('ribbons of different widths', () => {
  const size = { width: '1 in', height: '0.25 in', gap: '0 in', evenWidth: '1.25 in' };
  const made = country({
    'qq-right': { ribbon: size, rows: { short: 'bottom', shift: '-1/8 in', edge: 'right', lapel: [2] } },
    'qq-left': { ribbon: size, rows: { shift: '1/8 in', edge: 'left' } },
    'qq-center': { ribbon: { ...size, evenWidth: undefined }, rows: { shift: '-1/8 in' } },
  });
  // At 96 pixels per inch, a is 96 wide and w is 144
  made.ribbons.push({ id: 'qq-w', name: 'wide', branch: ['qq-right', 'qq-left', 'qq-center'], stripes: '[$white=1]', width: '1.5 in' });

  /** [left, right] of each row from the top, measured from the left of the rack's first full row */
  const rows = (branch: string, header: string, rack: string) => {
    const text = rack.split('|').map(row => [...row].map(letter => `qq-${letter}`).join()).join('|');
    const svg = render(`rack/v1;br:qq-${branch};tx:flat;${header}${text}`, { collections: [made], onWarning() {} });
    const all = [...svg.matchAll(/<rect x="([\d.]+)" y="(\d+)" width="([\d.]+)" height="\d+" fill="#FFFFFF"/g)].map(m => m.map(Number));
    const [, , width] = svg.match(/viewBox="(\S+) \S+ (\S+)/)!.map(Number);
    expect(Math.max(...all.map(([, x, , w]) => x! + w!))).toBeLessThanOrEqual(width!);
    return [...Map.groupBy(all, m => m[2]).values()].map(row => [Math.min(...row.map(m => m[1]!)), Math.max(...row.map(m => m[1]! + m[3]!))] as const);
  };
  const rightEdges = (r: (readonly [number, number])[]) => r.map(row => row[1] - r[0]![1]);
  const leftEdges = (r: (readonly [number, number])[]) => r.map(row => row[0] - r[0]![0]);
  const centers = (r: (readonly [number, number])[]) => r.map(row => (row[0] + row[1] - r[0]![0] - r[0]![1]) / 2);

  it('keep the edge a straight line', () => {
    expect(rightEdges(rows('right', '', 'www|abc|waw|def'))).toEqual([0, 12, 24, 36]);
    expect(leftEdges(rows('left', '', 'www|abc|waw|def'))).toEqual([0, -12, -24, -36]);
    // Without an edge they are centered, as before
    expect(centers(rows('center', '', 'www|abc|waw|def'))).toEqual([0, 12, 24, 36]);
  });

  it('put a short row on the center of the row next to it', () => {
    const [full, wide, short] = centers(rows('right', '', 'abc|www|d'));
    expect(short).toBe(wide);
    expect(wide).not.toBe(full);
    const [top, below] = centers(rows('left', '', 'a|www|abc'));
    expect(top).toBe(below);
    expect(centers(rows('right', '', 'abc|wd|e'))).toEqual([0, 0, 0]);
  });

  it('line up the rows beside the lapel, and center a short row under them', () => {
    expect(rightEdges(rows('right', 'ra:tr;', 'aw|abc|www'))).toEqual([0, 12, 24]);
    expect(centers(rows('right', 'ra:tr;', 'aw|bc'))).toEqual([0, 0]);
    // The lapel is on the right, whichever side is the edge
    expect(rightEdges(rows('left', 'ra:tr;', 'aw|abc'))).toEqual([0, -12]);
  });

  it('put a short row on the side that the rack asks for', () => {
    expect(rightEdges(rows('right', 'ra:r;', 'www|abc|d'))).toEqual([0, 12, 24]);
    const [, full, short] = leftEdges(rows('right', 'ra:l;', 'www|abc|d'));
    expect(short! - full!).toBe(12);
  });

  it('line up the longest rows when none is full', () => {
    expect(rightEdges(rows('right', '', 'ww|ab'))).toEqual([0, 12]);
    expect(centers(rows('right', '', 'ww|a'))).toEqual([0, 0]);
    expect(rows('right', '', 'a')).toEqual([[100, 196]]); // in the middle, with the usual margin of 4
  });

  it('can all have one width, foreign ones too, where the branch allows it', () => {
    const draw = (branch: string, header: string) => {
      const found: string[] = [];
      const svg = render(`rack/v1;br:${branch};tx:flat;${header}qq-a,qq-w,army-soldier,[$white=1]`, {
        collections: [made], onWarning: (message, code) => { if (code === 'INVALID_FIELD_VALUE') found.push(message); },
      });
      const width = Number(svg.match(/viewBox="\S+ \S+ (\S+)/)![1]) - 8;
      return { width, white: [...svg.matchAll(/width="([\d.]+)" height="\d+" fill="#FFFFFF"/g)].map(m => Number(m[1])), found };
    };
    expect(draw('qq-right', 'rw:4;wd:even;')).toEqual({ width: 4 * 120, white: [120, 120, 120], found: [] });
    expect(draw('qq-right', 'rw:4;')).toEqual({ width: 3 * 96 + 144, white: [96, 144, 96], found: [] });
    const none = draw('qq-center', 'rw:4;wd:even;');
    expect(none.width).toEqual(3 * 96 + 144);
    expect(none.found).toEqual(['"br:qq-center" has no one width for all ribbons, so "wd:even" does nothing.']);
  });

  it('are kept by the encoder', () => {
    expect(encode({ branch: 'qq-right', awards: ['qq-a'], header: { wd: 'even' } }, { collections: [made] })).toContain(';wd:even;qq-a');
  });

  it('refuse a width that is not a length, and pass over an edge that is not known', () => {
    const wrong = country({ qq: { ribbon: { evenWidth: 'wide' } } });
    expect(checkCollection(wrong).join()).toContain('"evenWidth" must be a length');
    expect(checkCollection(country({ qq: { rows: { edge: 'top' as 'left' } } })).join()).toContain('edge "top" is not known');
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

describe('devices that share a place', () => {
  // Each is 10 wide in its box and has its own height in 1/96 inch, which is a pixel
  const shape = (height: number, stack?: DeviceStack): CollectionDevice =>
    ({ name: 'x', height: `${height / 96} in`, box: [height, height], layers: [{ path: `M0,0H${height}` }], materials: ['g'], count: true, ...(stack && { stack }) });
  const file: Collection = {
    ...country({ 'qq-x': {}, 'qq-y': { deviceStyle: 'centered' } }),
    devices: {
      'qq-main': shape(12), 'qq-top': shape(5, 'above'), 'qq-foot': shape(6, 'below'), 'qq-back': shape(16, 'behind'), 'qq-on': shape(8, 'front'), 'qq-full': shape(36), 'qq-tall': shape(23, 'below'),
    },
  };
  file.ribbons.push({ id: 'qq-built', name: 'built', branch: ['qq-x'], stripes: '[$white=1]', devices: 'qq-main' });

  /** What is drawn, from back to front, as size and center. The ribbon is 132 by 36, at 4, 4. */
  const drawn = (devices: string, ribbon = '[$white=1]', branch = 'qq-x') => {
    const svg = render(`rack/v1;br:${branch};rw:1;tx:flat;${ribbon}~${devices}`, { collections: [file], onWarning() {} });
    return [...svg.matchAll(/translate\(([\d.-]+) ([\d.-]+)\) scale\(([\d.]+)\) translate\(-([\d.]+)/g)]
      .map(m => ({ size: Math.round(Number(m[4]) * 2 * Number(m[3]) * 10) / 10, x: Number(m[1]) - 70, y: Number(m[2]) - 22 }));
  };

  it('go above and below the one written before them, as a column in the middle', () => {
    // 5 + 1 + 12 + 1 + 6 = 25 high
    expect(drawn('qq-main.qq-foot.qq-top')).toEqual([
      { size: 12, x: 0, y: -0.5 }, { size: 5, x: 0, y: -10 }, { size: 6, x: 0, y: 9.5 },
    ]);
  });

  it('can be three high above one device', () => {
    const [main, ...bars] = drawn('qq-main1.qq-top3');
    expect(bars.map(b => b.x)).toEqual([0, 0, 0]);
    expect(new Set(bars.map(b => b.y)).size).toBe(3);
    expect(bars.every((b, i) => b.y < (i === 0 ? main! : bars[i - 1]!).y)).toBe(true);
  });

  it('go behind or in front, without moving it', () => {
    expect(drawn('qq-main.qq-on.qq-back')).toEqual([{ size: 16, x: 0, y: 0 }, { size: 12, x: 0, y: 0 }, { size: 8, x: 0, y: 0 }]);
  });

  it('keep their size when they fit the ribbon exactly, or lie on one another', () => {
    expect(drawn('qq-full.qq-on')).toEqual([{ size: 36, x: 0, y: 0 }, { size: 8, x: 0, y: 0 }]);
    expect(drawn('qq-main.qq-tall').map(d => d.size)).toEqual([12, 23]);
  });

  it.each([2, 3])('can lie on the middle of %i copies, without pushing them apart', n => {
    const plain = drawn(`qq-main${n}`);
    expect(drawn(`qq-on.qq-main${n}`)).toEqual([...plain, { size: 8, x: 0, y: 0 }]);
    expect(drawn(`qq-main${n}.qq-back`)).toEqual([{ size: 16, x: 0, y: 0 }, ...plain]);
  });

  it('join a device that is built into the award', () => {
    expect(drawn('qq-foot', 'qq-built')).toEqual(drawn('qq-main.qq-foot'));
  });

  it('leave a row of others as it was', () => {
    const plain = drawn('qq-main.qq-main.qq-main');
    const stacked = drawn('qq-main.qq-main.qq-foot.qq-main');
    expect(stacked.filter(d => d.size === 12).map(d => d.x)).toEqual(plain.map(d => d.x));
    expect(stacked.find(d => d.size === 6)!.x).toBe(plain[1]!.x);
  });

  it('join the next device when they are written first, and one with the same position', () => {
    expect(drawn('qq-foot.qq-main')).toEqual(drawn('qq-main.qq-foot'));
    const [left, foot, right] = drawn('qq-main@l.qq-foot@l.qq-main@r');
    expect(foot!.x).toBe(left!.x);
    expect(right!.x).toBeGreaterThan(left!.x);
    expect(drawn('qq-main@l.qq-main@r.qq-foot')[2]!.x).toBe(right!.x);
  });

  it('are drawn alone, or as a column, without a device to join', () => {
    expect(drawn('qq-foot')).toEqual([{ size: 6, x: 0, y: 0 }]);
    expect(drawn('qq-top3').map(d => [d.x, d.y])).toEqual([[0, 6], [0, 0], [0, -6]]);
  });

  it('shrink to stay on the ribbon, in both styles', () => {
    for (const branch of ['qq-x', 'qq-y']) {
      const column = drawn('qq-main.qq-top6.qq-foot2', undefined, branch);
      expect(column).toHaveLength(9);
      for (const { size, y } of column) expect(Math.abs(y) + size / 2).toBeLessThanOrEqual(18.05);
    }
  });
});

describe('what branches share', () => {
  const shared = { precedence: ['qq-b', 'qq-a', '*'], rows: { length: 2 } };
  const file: Collection = { ...country({ 'qq-x': {}, 'qq-y': { rows: { length: 4 } }, 'qq-z': { precedence: ['qq-a', 'qq-b'] } }), everyBranch: shared };
  file.ribbons.forEach(ribbon => { ribbon.branch = ['*']; });
  const encoded = (branch: string) => run({ branch, awards: ['qq-a', 'qq-b', 'qq-c', 'qq-d'] }, [file]);

  it('is written once, and a branch can have its own instead', () => {
    expect(encoded('qq-x').main).toEqual([['qq-b', 'qq-a'], ['qq-c', 'qq-d']]);
    expect(encoded('qq-y').main).toEqual([['qq-b', 'qq-a', 'qq-c', 'qq-d']]);
    expect(encoded('qq-z').main).toEqual([['qq-a', 'qq-b'], ['qq-c', 'qq-d']]);
  });

  it('gives a ribbon to every branch', () => {
    const { ribbons, everyBranch } = expandCollection(file);
    expect(ribbons[0]!.branch).toEqual(['qq-x', 'qq-y', 'qq-z']);
    expect(everyBranch).toBeUndefined();
  });

  it.each<[object, string]>([
    [{ everyBranch: [] }, '"everyBranch" must be an object'],
    [{ everyBranch: { name: 'All' } }, '"everyBranch": "name" is not known'],
    [{ everyBranch: { precedence: ['qq-none'] } }, 'there is no ribbon "qq-none"'],
    [{ samples: {} }, '"samples" must be a list'],
    [{ samples: [{ name: 'S' }] }, 'needs a "name" and a "rack"'],
    [{ samples: [{ name: 'S', rack: 'rack/v1;br:us-army;army-ph' }] }, 'have a "br" of this collection'],
    [{ samples: [{ name: 'S', rack: 'br:qq-x;qq-a' }] }, 'must start with "rack/v1;"'],
  ])('refuses %j', (change, message) => {
    expect(checkCollection({ ...file, ...change } as Collection).join('\n')).toContain(message);
  });

  it('accepts a sample with the fields in any order', () => {
    expect(checkCollection({ ...file, samples: [{ name: 'S', rack: 'rack/v1;rw:4;br:qq-x;qq-a' }] })).toEqual([]);
  });
});
