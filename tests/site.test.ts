import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, beforeEach, describe, it, expect } from 'vitest';
import { countriesFrom, deviceControls, groupRibbons, loadCountries, missingBranch, plain } from '../docs/countries.js';
import { buildSite } from '../scripts/build-site.mjs';
import { render } from '../src/index.js';
import { exampleCountry } from './countries.js';

/** How the website finds the country files, tried with the made-up country in SPEC.md */

const example = exampleCountry();
const labels = (country: unknown, countries = countriesFrom([example])) =>
  groupRibbons(countries, country as any).map(group => group.label);

/** Answers like the site's folder of country files */
const serving = (files: Record<string, unknown>) => async (path: string) => {
  if (!(path in files)) throw new Error(`404 ${path}`);
  return files[path];
};

describe('the build', () => {
  let root: string;
  beforeEach(() => {
    root = mkdtempSync(join(tmpdir(), 'rackspec-'));
    for (const folder of ['dist', 'docs', 'collections']) mkdirSync(join(root, folder));
    writeFileSync(join(root, 'dist/index.js'), 'library');
    writeFileSync(join(root, 'collections/us.json'), '{}');
  });
  afterEach(() => rmSync(root, { recursive: true, force: true }));
  const list = () => JSON.parse(readFileSync(join(root, 'docs/collections/index.json'), 'utf8'));

  it('offers every country file, and drops one that is gone', async () => {
    writeFileSync(join(root, 'collections/ex.json'), JSON.stringify(example));
    buildSite(root);
    expect(readFileSync(join(root, 'docs/rackspec.js'), 'utf8')).toBe('library');
    expect(list()).toEqual(['ex.json']);
    const countries = await loadCountries(async (path: string) => JSON.parse(readFileSync(join(root, 'docs', path), 'utf8')));
    expect(countries.all.map(c => c.id)).toEqual(['us', 'ex']);
    expect(countries.problems).toEqual([]);

    rmSync(join(root, 'collections/ex.json'));
    buildSite(root);
    expect(list()).toEqual([]);
  });
});

describe('loading the countries', () => {
  it('keeps the others when a file is missing or wrong', async () => {
    const countries = await loadCountries(serving({
      'collections/index.json': ['ex.json', 'gone.json', 'bad.json'],
      'collections/ex.json': example,
      'collections/bad.json': { ...example, id: 'bad' },
    }));
    expect(countries.all.map(c => c.id)).toEqual(['us', 'ex']);
    expect(countries.problems).toEqual([expect.stringContaining('gone.json'), expect.stringContaining('bad.json')]);
  });

  it('still offers the US without a list', async () => {
    const countries = await loadCountries(serving({}));
    expect(countries.all.map(c => c.id)).toEqual(['us']);
    expect(countries.problems).toHaveLength(1);
  });
});

describe('choosing by country and branch', () => {
  const countries = countriesFrom([example]);

  it('finds the country of a branch', () => {
    expect(countries.countryOf('us-navy')?.id).toBe('us');
    expect(countries.countryOf('ex-navy')?.id).toBe('ex');
    expect(countries.countryOf('toString')).toBeUndefined();
    expect(countries.branchesOf(example).map(b => b.name)).toEqual(['Example Army', 'Example Navy']);
  });

  it('puts every ribbon in one group of its own country', () => {
    for (const country of countries.all) {
      const grouped = groupRibbons(countries, country).flatMap(group => group.ribbons.map(r => r.id));
      expect(grouped.sort()).toEqual(country.ribbons.map((r: { id: string }) => r.id).sort());
    }
    expect(labels(countries.all[0])).toEqual(['All branches', 'US Army', 'US Navy, US Marine Corps', 'US Navy']);
    expect(labels(example)).toEqual(['All branches', 'Example Navy']);
  });

  it('reads what the branches of a country share', () => {
    const { branches, ...rest } = example;
    const shared = countriesFrom([{ ...rest, everyBranch: { rows: { length: 5 } }, branches, ribbons: example.ribbons.map(r => ({ ...r, branch: ['*'] })) }]);
    expect(shared.countryOf('ex-navy')?.branches?.['ex-navy']?.rows?.length).toBe(5);
    expect(labels(shared.all[1], shared)).toEqual(['All branches']);
  });

  it('says what is missing for a script it has no country for', () => {
    expect(missingBranch(countries, 'ex-army')).toBeNull();
    expect(missingBranch(countries, 'ex-space')).toContain('Example has no branch “ex-space”');
    expect(missingBranch(countries, 'zz-army')).toContain('no country file for “zz-army”');
  });

  it('finds names without their accents', () => {
    expect(plain('Krzyż Zasługi Łódź')).toBe('krzyz zaslugi lodz');
    expect(plain('Ærø, Đà Nẵng, Größe')).toBe('aero, da nang, grosse');
  });

  it('offers the devices a country adds, with codes that draw', () => {
    const controls = deviceControls(example);
    expect(controls.map(c => c.label)).toEqual(['Crown, for another award, gold', 'Crown, for another award, silver']);
    expect(deviceControls(countries.all[0])).toEqual([]);
    for (const { type, material } of controls) {
      const warnings: string[] = [];
      render(`rack/v1;br:ex-army;ex-merit~${type}${material}2`, { collections: [example], onWarning: w => warnings.push(w) });
      expect(warnings).toEqual([]);
    }
  });
});
