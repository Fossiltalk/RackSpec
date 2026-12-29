import { describe, it, expect } from 'vitest';
import { parse, renderSpec, renderLayout, PALETTE } from '../src/index.js';
import type { RegistryEntry } from '../src/index.js';

/**
 * Racks arrive in links and ribbon collections come from other people, so neither may freeze
 * the page that draws them or put markup into it.
 */

const HEAD = 'rack/v1;br:us-army;';
const MAX_LENGTH = 10_000;

function draw(spec: string, registry?: RegistryEntry[]) {
  const warnings: string[] = [];
  const svg = renderSpec(spec, { registry, onWarning: w => warnings.push(w) });
  return { svg, warnings };
}

describe('limits', () => {
  it.each(['mbr', 'olc', 'st', 'stc', 'hg', 'knt'])('draws at most 10 of %s', type => {
    const huge = draw(`${HEAD}[#000000=1]~${type}999999`);
    expect(huge.svg).toBe(draw(`${HEAD}[#000000=1]~${type}10`).svg);
    expect(huge.warnings.join()).toContain('too large');
  });

  it('draws at most 20 devices on a ribbon', () => {
    const count = (svg: string) => svg.match(/<polygon/g)!.length;
    const twenty = draw(`${HEAD}[#000000=1]~stc10.stc10`);
    expect(count(twenty.svg)).toBe(20);
    expect(twenty.warnings).toEqual([]);

    const more = draw(`${HEAD}[#000000=1]~stc10.stc10.stc`);
    expect(count(more.svg)).toBe(20);
    expect(more.warnings.join()).toContain('20');
  });

  it('limits rack objects that did not come from the parser', () => {
    const rack = parse(`${HEAD}army-bsm`);
    rack.leftRows[0]![0]!.decorations = Array.from({ length: 200_000 }, () => (
      { kind: 'device' as const, typeCode: 'vd', pos: 'l' as const }));
    const svg = renderLayout(rack, { onWarning() {} });
    expect(svg.match(/<text/g)).toHaveLength(20);
  });

  it('refuses a rack that is too long', () => {
    const fits = (HEAD + 'army-bsm').padEnd(MAX_LENGTH, 'x');
    const tooLong = expect.objectContaining({ code: 'TOO_LONG' });
    expect(() => draw(fits)).not.toThrow();
    expect(() => draw(`${fits}x`)).toThrow(tooLong);
    expect(() => draw(btoa(`${fits}x`))).toThrow(tooLong);
  });

  /** The longest rack made by repeating an item */
  const fill = (start: string, item: (i: number) => string, separator: string, end = '') => {
    let text = start + item(0);
    for (let i = 1; text.length + separator.length + item(i).length + end.length <= MAX_LENGTH; i++) {
      text += separator + item(i);
    }
    return text + end;
  };
  it.each([
    ['unknown ribbons', fill(HEAD, i => `zz${i}`, ',')],
    ['one long unknown code', fill(HEAD, () => 'a', '')],
    ['ribbons full of devices', fill(HEAD, () => 'a~stc10.stc10', ',')],
    ['stripes', fill(`${HEAD}[`, () => '$white=1', '_', ']')],
  ])('draws the longest rack of %s quickly', (_, spec) => {
    const start = performance.now();
    draw(spec);
    expect(performance.now() - start).toBeLessThan(3000);
  });
});

describe('markup', () => {
  const ATTACK = '"/><script>alert(1)</script><rect fill="';
  const ribbon = (extra: Partial<RegistryEntry>): RegistryEntry[] =>
    [{ id: 'x', name: 'X', branch: ['us-army'], stripes: [{ color: '#112233', width: 1 }], ...extra }];

  it.each([ATTACK, 'url(https://example.com/a)', 'red', '#12345', '', 5 as unknown as string])(
    'replaces the registry color %j with gray, and warns', color => {
      for (const extra of [
        { stripes: [{ color, width: 1 }] },
        { stars: { color, diameter: 8, at: [[0.5, 0.5]] as [number, number][] } },
      ]) {
        const { svg, warnings } = draw(`${HEAD}x`, ribbon(extra));
        expect(svg).toContain('fill="#CCCCCC"');
        expect(svg).not.toContain(`fill="${color}"`);
        expect(svg).not.toContain('<script');
        expect(warnings).toHaveLength(1);
      }
    });

  it('accepts registry colors in either case', () => {
    const { svg, warnings } = draw(`${HEAD}x`, ribbon({ stripes: [{ color: '#aaBBcc', width: 1 }] }));
    expect(svg).toContain('fill="#aaBBcc"');
    expect(warnings).toEqual([]);
  });

  it('checks colors added to the palette', () => {
    const white = PALETTE['white']!;
    PALETTE['white'] = ATTACK;
    try {
      const entry = ribbon({ stripes: [{ color: '$white', width: 1 }] });
      expect(draw(`${HEAD}x`, entry).svg).not.toContain('<script');
      expect(draw(`${HEAD}[$white=1]`).svg).not.toContain('<script');
    } finally {
      PALETTE['white'] = white;
    }
  });

  it.each(['constructor', 'toString', 'valueOf'])('treats $%s as an unknown color', name => {
    const { svg, warnings } = draw(`${HEAD}[$${name}=1]`);
    expect(svg).toContain('fill="#CCCCCC"');
    expect(warnings).toHaveLength(1);
  });

  it.each(['num', 'dsk', 'clsp'])('escapes the text of %s in a rack object', typeCode => {
    const rack = parse(`${HEAD}army-bsm`);
    rack.leftRows[0]![0]!.decorations = [{ kind: 'device', typeCode, param: '<script>&' }];
    const svg = renderLayout(rack, { onWarning() {} });
    expect(svg).not.toContain('<script');
    expect(svg).toContain('&lt;script&gt;&amp;');
  });
});
