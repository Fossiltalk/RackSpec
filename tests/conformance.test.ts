import { readFileSync } from 'node:fs';
import { describe, it, expect } from 'vitest';
import { getDefaultRegistry, parse, serialize, RackSpecParseError } from '../src/index.js';
import { addCollections } from '../src/registry.js';
import { resolveLayout } from '../src/layout.js';
import { withWarnings } from '../src/warnings.js';

/** The shared cases in conformance/, which any other reader can run too, and SPEC.md's grammar */

const read = (path: string) => readFileSync(new URL(`../${path}`, import.meta.url), 'utf8');

interface ParseCase {
  name: string;
  text: string;
  error?: string;
  rack?: object;
  canonical?: string;
  warnings?: string[];
}
interface LayoutCase {
  name: string;
  text: string;
  ribbons: { box: number[]; devices?: [string, number][] }[];
  warnings?: string[];
}
const parseCases: ParseCase[] = JSON.parse(read('conformance/parse.json'));
const layoutCases: LayoutCase[] = JSON.parse(read('conformance/layout.json'));

/** The example in SPEC.md, which some layout cases use */
const collections = [JSON.parse(read('SPEC.md').match(/```json\n([^]*?)```/)![1]!)];

function attempt(text: string) {
  const warnings: string[] = [];
  try {
    return { rack: parse(text, { onWarning: (_, code) => warnings.push(code) }), warnings };
  } catch (e) {
    expect(e).toBeInstanceOf(RackSpecParseError);
    return { error: (e as RackSpecParseError).code };
  }
}

describe('conformance/parse.json', () => {
  it.each(parseCases)('$name', ({ text, error, rack, canonical, warnings = [] }) => {
    const result = attempt(text);
    expect(result.error).toBe(error);
    if (!result.rack) return;
    expect(JSON.parse(JSON.stringify(result.rack))).toEqual(rack);
    expect([...result.warnings].sort()).toEqual([...warnings].sort());
    expect(serialize(result.rack)).toBe(canonical);
    expect(serialize(attempt(canonical!).rack!)).toBe(canonical);
  });

  it('has a case for every error', () => {
    const table = read('SPEC.md').split('| Code | Cause | Example |')[1]!.split('\n\n')[0]!;
    const codes = [...table.matchAll(/^\| `([A-Z_]+)`/gm)].map(m => m[1]);
    expect(new Set(parseCases.flatMap(c => c.error ?? []))).toEqual(new Set(codes));
  });
});

describe('conformance/layout.json', () => {
  it.each(layoutCases)('$name', ({ text, ribbons, warnings = [] }) => {
    const seen: string[] = [];
    const layout = withWarnings((_, code) => seen.push(code), () => resolveLayout(parse(text, { collections }), addCollections(getDefaultRegistry(), collections)));
    expect(seen).toEqual(warnings);

    const drawn = [layout.left, layout.right].flatMap(block => block?.ribbons ?? []);
    expect(drawn).toHaveLength(ribbons.length);
    ribbons.forEach(({ box, devices = [] }, i) => {
      const { x, y, width, height, devices: placed } = drawn[i]!;
      [x, y, width, height].forEach((value, j) => expect(Math.abs(value - box[j]!)).toBeLessThanOrEqual(0.5));
      const sorted = [...placed].sort((a, b) => a.cx - b.cx);
      expect(sorted.map(d => d.typeCode + (d.material ?? ''))).toEqual(devices.map(([type]) => type));
      sorted.forEach((d, j) => expect(Math.abs(d.cx - devices[j]![1])).toBeLessThanOrEqual(0.5));
    });
  });
});

/** Turns the first grammar in SPEC.md into a regular expression. No rule refers to itself, so this ends. */
function grammar(): RegExp {
  const block = read('SPEC.md').match(/```ebnf\n([^]*?)```/)![1]!;
  const rules = new Map([...block.matchAll(/^(\w+)\s*::= (.*)$/gm)].map(m => [m[1]!, m[2]!]));
  const hex = (_: string, code: string) => '\\x' + code.padStart(2, '0');
  const expand = (name: string): string => {
    const rule = rules.get(name);
    if (!rule) throw new Error(`The grammar has no rule "${name}"`);
    const pattern = rule.replace(/"([^"]*)"|\[([^\]]*)\]|([a-z]+)|\s+/g, (_, literal, set, ref) => {
      if (literal !== undefined) return literal.replace(/[^A-Za-z0-9]/g, (c: string) => hex(c, c.charCodeAt(0).toString(16)));
      if (set !== undefined) return '[' + set.replace(/#x([0-9A-F]+)/g, hex) + ']';
      return ref ? expand(ref) : '';
    });
    return `(?:${pattern})`;
  };
  return new RegExp(`^${expand('rack')}$`);
}

describe('the grammar in SPEC.md', () => {
  const syntax = grammar();
  /** Errors in text that the grammar allows */
  const BEYOND_GRAMMAR = new Set(['MISSING_BR', 'EMPTY_ROW_BLOCK']);
  const plain = parseCases.filter(c => c.text.trim().startsWith('rack/v') && !BEYOND_GRAMMAR.has(c.error ?? ''));

  it.each(plain)('agrees with the parser: $name', ({ text, error }) => {
    expect(syntax.test(text)).toBe(error === undefined);
  });

  it('agrees with the parser on damaged racks', () => {
    const rack = 'rack/v1;br:us-army;x-a:1;army-bsm~olcb1.vd@l,[$white=1_#00FF00=20]~@f:gold|army-ph;army-puc';
    const characters = ';|,~.[]_=:@$# aZ09-';
    const differ: string[] = [];
    for (let i = 0; i < rack.length; i++) {
      const damaged = [rack.slice(0, i) + rack.slice(i + 1)];
      for (const c of characters) {
        damaged.push(rack.slice(0, i) + c + rack.slice(i), rack.slice(0, i) + c + rack.slice(i + 1));
      }
      for (const text of damaged) {
        const { error } = attempt(text);
        if (!BEYOND_GRAMMAR.has(error ?? '') && syntax.test(text) !== (error === undefined)) differ.push(`${text} ${error}`);
      }
    }
    expect(differ).toEqual([]);
  });
});
