import { readFileSync } from 'node:fs';
import { checkCollection, parse, render } from 'rackspec';
import { describe, expect, it } from 'vitest';

const read = (path: string) => JSON.parse(readFileSync(new URL(`../${path}`, import.meta.url), 'utf8'));
const pl = read('collections/pl.json');
const specifications: Record<string, { status: string; source: string; width: number; stripes: [number, string, string][] }> =
  read('specifications/pl-ribbons.json');
const artwork = pl.ribbons.filter((ribbon: { aliasOf?: string }) => !ribbon.aliasOf);

describe('Polish collection', () => {
  it('has no mistakes', () => {
    expect(checkCollection(pl)).toEqual([]);
  });

  it('has a specification for every ribbon with its own artwork, and nothing else', () => {
    expect(artwork.map((ribbon: { id: string }) => ribbon.id).sort()).toEqual(Object.keys(specifications).sort());
  });

  it('draws every code without a warning', () => {
    for (const { id } of pl.ribbons) {
      const warnings: string[] = [];
      render(`rack/v1;br:pl-army;${id}`, { collections: [pl], onWarning: (message: string) => warnings.push(message) });
      expect(warnings, id).toEqual([]);
    }
  });

  it.each(Object.entries(specifications))('%s has the specified stripes', (id, { width, stripes, source }) => {
    const ribbon = artwork.find((one: { id: string }) => one.id === id);
    expect(ribbon.source).toBe(source);
    expect(stripes.reduce((sum, [mm]) => sum + mm, 0)).toBe(width);

    const rack = parse(`rack/v1;br:pl-army;${ribbon.stripes}`, { collections: [pl] });
    const ref = rack.leftRows[0][0].ref;
    if (ref.kind !== 'inline') throw new Error('expected stripes');
    // The collection writes widths in half millimetres, because some stripes are 7.5 mm.
    expect(ref.stripes.map((stripe) => [stripe.width / 2, stripe.palette])).toEqual(
      stripes.map(([mm, , color]) => [mm, `pl-${color}`]),
    );
  });
});
