import { readFileSync } from 'node:fs';
import { describe, it, expect, vi, afterEach } from 'vitest';
import { parse } from '../src/parser.js';
import { renderSpec } from '../src/index.js';
import { resolveAliases } from '../src/data/ribbons/index.js';
import { getDefaultRegistry, resolveStripeColor } from '../src/registry.js';

const { entries } = getDefaultRegistry();

/** Different awards that share a name once the branch is removed */
const NOT_THE_SAME_AWARD = new Set(['Medal of Honor']);

function warningsFor(spec: string): string[] {
  const warnings: string[] = [];
  renderSpec(spec, { onWarning: w => warnings.push(w) });
  return warnings;
}

function artwork(id: string): string {
  const { stripes } = entries.get(id)!;
  const total = stripes.reduce((sum, s) => sum + s.width, 0);
  return stripes.map(s => `${resolveStripeColor(s.color)} ${(s.width / total).toFixed(4)}`).join(' | ');
}

describe('ribbon codes', () => {
  afterEach(() => vi.restoreAllMocks());

  it.each([
    ['army-msm', 'meritorious-service'],
    ['army-afrm', 'armed-forces-reserve'],
    ['army-mfo', 'mfo-medal'],
  ])('%s and %s are one award and should look the same', (a, b) => {
    expect(artwork(a)).toBe(artwork(b));
  });

  it('warns about a device the ribbon does not authorize', () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    renderSpec('rack/v1;br:us-army;army-ph~stcb2');
    expect(warn).toHaveBeenCalled();
  });

  it('reports a third row block instead of dropping it', () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    parse('rack/v1;br:us-army;army-ph;army-puc;army-muc');
    expect(warn).toHaveBeenCalled();
  });

  it('every alias shares the artwork of a ribbon that has its own', () => {
    const aliases = [...entries.values()].filter(e => e.aliasOf);
    expect(aliases.length).toBeGreaterThan(0);
    for (const alias of aliases) {
      expect(alias.stripes).toBe(entries.get(alias.aliasOf!)!.stripes);
    }
  });

  it('one award never has two artwork definitions', () => {
    const seen = new Map<string, string>();
    for (const e of entries.values()) {
      if (e.aliasOf) continue;
      const name = e.name.replace(/ \((Army|Navy|Navy\/USMC)\)$/, '');
      if (NOT_THE_SAME_AWARD.has(name)) continue;
      expect(seen.get(name), `${e.id} repeats ${seen.get(name)}`).toBeUndefined();
      seen.set(name, e.id);
    }
  });

  it('rejects an alias of a missing ribbon or of another alias', () => {
    const base = { name: 'x', branch: [] };
    expect(() => resolveAliases([{ ...base, id: 'a', aliasOf: 'nope' }])).toThrow('nope');
    expect(() => resolveAliases([
      { ...base, id: 'a', stripes: [] }, { ...base, id: 'b', aliasOf: 'a' }, { ...base, id: 'c', aliasOf: 'b' },
    ])).toThrow('"c"');
  });

  it.each([
    ['us-army', 'bsm', 'army-bsm'],
    ['us-navy', 'bsm', 'navy-bsm'],
    ['us-army', 'army-arcmo', 'army-arcom'],
    ['us-army', 'bronze-star-medal', 'bronze-star'],
    ['us-navy', 'navy-comendation', 'navy-commendation'],
  ])('%s: suggests a match for "%s"', (branch, typed, expected) => {
    expect(warningsFor(`rack/v1;br:${branch};${typed}`)).toEqual([
      `Unknown ribbon "${typed}", drawn as a gray bar. Did you mean "${expected}"?`,
    ]);
  });

  it('does not guess when nothing is close', () => {
    expect(warningsFor('rack/v1;br:us-army;zzzzzzzzzzzz')[0]).not.toContain('Did you mean');
  });

  it('reports ignored header fields and values', () => {
    expect(warningsFor('rack/v1;br:us-army;rw:5;zz:1;army-ph')).toHaveLength(2);
  });

  it.each(['index.html', 'designer.html'])('every rack on %s renders without device or header warnings', page => {
    const html = readFileSync(new URL(`../docs/${page}`, import.meta.url), 'utf8');
    const specs = [...html.matchAll(/rack\/v1;[^"'`<$]+(?=["'])/g)].map(m => m[0]);
    for (const spec of specs) {
      expect(warningsFor(spec).filter(w => !w.includes('"rvn-'))).toEqual([]);
    }
  });

  it('accepts a space after a semicolon', () => {
    expect(parse('rack/v1; br:us-army;army-ph').header.br).toBe('us-army');
  });
});
