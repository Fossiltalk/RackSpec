import { readFileSync } from 'node:fs';
import { describe, it, expect } from 'vitest';
import { renderSpec } from '../src/index.js';
import type { Collection, RegistryEntry } from '../src/index.js';

import { exampleCountry } from './countries.js';

const HEAD = 'rack/v1;br:us-army;';

/** A rack that gives each warning, and nothing else */
const CASES: [code: string, spec: string, registry?: object[], collections?: object[]][] = [
  ['UNKNOWN_FIELD', 'rack/v1;br:us-army;precedence:auto;army-bsm'],
  ['INVALID_FIELD_VALUE', `${HEAD}rw:11;army-bsm`],
  ['INVALID_FIELD_VALUE', `${HEAD}wd:even;army-bsm`],
  ['EXTRA_BLOCK', `${HEAD}army-bsm;army-puc;army-muc`],
  ['UNKNOWN_COLOR', `${HEAD}[$nope=1]`],
  ['UNKNOWN_DECORATION', `${HEAD}army-bsm~!!`],
  ['UNKNOWN_DECORATION', `${HEAD}army-bsm~mpl`],
  ['DEVICE_DETAIL', `${HEAD}army-bsm~vd3`],
  ['DEVICE_DETAIL', `${HEAD}army-bsm~vd:abc`],
  ['DEVICE_DETAIL', `${HEAD}[$white=1]~olc:3`],
  ['DEVICE_DETAIL', `${HEAD}[$white=1]~mbr:3`],
  ['DEVICE_DETAIL', `${HEAD}[$white=1]~num`],
  ['DEVICE_DETAIL', `${HEAD}[$white=1]~dsk`],
  ['DEVICE_DETAIL', `${HEAD}[$white=1]~clsp`],
  ['UNLISTED_DEVICE', `${HEAD}army-ph~stcb1`],
  ['UNKNOWN_RIBBON', `${HEAD}army-bms`],
  ['UNKNOWN_BRANCH', 'rack/v1;br:us-nvy;army-bsm'],
  ['ROW_TOO_LONG', `${HEAD}army-bsm,army-ph,army-arcom,army-aam`],
  ['TOO_MANY_DEVICES', `${HEAD}army-arcom~olcb11`],
  ['OUT_OF_ORDER', `${HEAD}army-ph,army-bsm`],
  ['GROUP_LIMIT', 'rack/v1;br:ex-army;ex-merit-1,ex-merit', [], [exampleCountry()]],
  ['DISPLAY', `${HEAD}ut:mess;army-bsm`],
  ['INVALID_REGISTRY_ENTRY', `${HEAD}army-bsm`, [{ id: 'x' }]],
  ['UNKNOWN_COLLECTION_PART', `${HEAD}army-bsm`, [], [{ format: 'rack-collection/v1', id: 'x', name: 'X', ribbons: [], sizes: 1 }]],
];

function codesFor(spec: string, registry?: object[], collections?: object[]): string[] {
  const codes: string[] = [];
  renderSpec(spec, {
    registry: registry as RegistryEntry[],
    collections: collections as Collection[],
    onWarning: (_, code) => codes.push(code),
  });
  return codes;
}

describe('warning codes', () => {
  it.each(CASES)('%s: %s', (code, spec, registry, collections) => {
    expect(codesFor(spec, registry, collections)).toEqual([code]);
  });

  it('are the ones in SPEC.md', () => {
    const spec = readFileSync(new URL('../SPEC.md', import.meta.url), 'utf8');
    const table = spec.split('| Warning | Cause |')[1]!.split('\n\n')[0]!;
    const documented = [...table.matchAll(/^\| `([A-Z_]+)`/gm)].map(m => m[1]);
    // Only sorting gives these: see arrange.test.ts and encode.test.ts
    expect(new Set([...CASES.map(c => c[0]), 'NO_PRECEDENCE', 'DUPLICATE_AWARD'])).toEqual(new Set(documented));
  });

  it('an added ribbon makes its branch known', () => {
    const registry = [{ id: 'uk-x', name: 'X', branch: ['uk'], stripes: [{ color: '#112233', width: 1 }] }];
    expect(codesFor('rack/v1;br:uk;uk-x', registry)).toEqual([]);
  });
});
