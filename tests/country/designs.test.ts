import { readdirSync } from 'node:fs';
import { describe, it, expect, inject } from 'vitest';
import { checkCollection, checkDesigns, render } from '../../src/index.js';
import type { OfficialDesigns } from '../../src/index.js';
import { isSkipped, readCountry, readJson } from '../countries.js';
import { checkDrawing } from '../drawing.js';

/**
 * Hard rules, run once for each country: its collection and its drawings must match the official designs in
 * the folder of the same name in specifications/. Correct the collection, or, if the transcription is
 * wrong, correct it against the source it cites.
 */

const id = inject('country');
const PARTS = ['dimensions', 'yarns', 'ribbons', 'devices', 'branches', 'precedence', 'unrecorded'];

describe.skipIf(isSkipped(id))(`${id}: official designs`, () => {
  const file = readCountry(id);
  const folder = `specifications/${id}`;
  const parts = readdirSync(new URL(`../../${folder}`, import.meta.url)).map(name => name.replace(/\.json$/, ''));
  const official = Object.fromEntries(parts.map(part => [part, readJson(`${folder}/${part}.json`)])) as unknown as OfficialDesigns;

  it('has the files it needs, and no others', () => {
    expect(parts).toEqual(expect.arrayContaining(PARTS.slice(0, 3)));
    expect(parts.filter(part => !PARTS.includes(part))).toEqual([]);
  });

  it('has a collection without mistakes, named after its file', () => {
    expect(file.id).toBe(id);
    expect(checkCollection(file)).toEqual([]);
  });

  it('has the official stripes, colors, sizes, devices, rows, groups and order of precedence', () => {
    expect(checkDesigns(file, official)).toEqual([]);
  });

  it.each((file.samples ?? []).map(sample => [sample.name, sample.rack]))('has a sample "%s" that draws without warnings', (_, rack) => {
    const warnings: string[] = [];
    render(rack, { collections: id === 'us' ? [] : [file], onWarning: message => warnings.push(message) });
    expect(warnings).toEqual([]);
  });

  it('draws every ribbon, device and row to match', () => {
    expect(checkDrawing(file, official)).toEqual([]);
  });
});
