import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { describe, it, expect } from 'vitest';
import { parse, renderSpec, RackSpecParseError } from '../src/index.js';
import * as layout from '../src/layout.js';
import { DEVICE_CONTROLS } from '../docs/designer-model.js';

/** Keeps the documentation true to the code. When a test here fails, one of the two is wrong. */

const root = new URL('../', import.meta.url);
const read = (path: string) => readFileSync(new URL(path, root), 'utf8');
const SPEC = read('SPEC.md');
const EXAMPLE = JSON.parse(SPEC.match(/```json\n([^]*?)```/)![1]!);

/** The rows under the SPEC.md table header that starts with these columns, as lists of cells */
function table(...columns: string[]): string[][] {
  const lines = SPEC.split('\n');
  const start = lines.findIndex(line => line.startsWith(`| ${columns.join(' | ')} |`));
  if (start === -1) throw new Error(`SPEC.md has no table with the columns ${columns.join(', ')}`);
  const rows = lines.slice(start + 2);
  return rows
    .slice(0, rows.findIndex(line => !line.startsWith('|')))
    .map(line => line.split(/(?<!\\)\|/).slice(1, -1).map(cell => cell.trim()));
}

/** The words in `backticks` */
const codes = (cell: string) => [...cell.matchAll(/`([^`]+)`/g)].map(m => m[1]);

function warningsFor(spec: string): string[] {
  const warnings: string[] = [];
  // Some examples use the collection that SPEC.md shows
  renderSpec(spec, { collections: [EXAMPLE], onWarning: w => warnings.push(w) });
  return warnings;
}

describe('examples in the documentation', () => {
  const failing = new Set(table('Code', 'Cause', 'Example').flatMap(row => codes(row[2])));
  const examples = ['README.md', 'SPEC.md', 'docs/samples.js', 'docs/index.html', 'docs/designer.html'].flatMap(file =>
    [...read(file).matchAll(/rack\/v1;br:[^\s"'`<]+/g)].map(m => [file, m[0]]),
  ).filter(([, spec]) => !failing.has(spec));

  it('are found', () => {
    for (const file of ['README.md', 'SPEC.md', 'docs/samples.js']) {
      expect(examples.map(([from]) => from)).toContain(file);
    }
  });

  it.each(examples)('%s: %s draws without warnings', (_file, spec) => {
    expect(warningsFor(spec)).toEqual([]);
  });
});

describe('SPEC.md', () => {
  it.each(table('Field', 'Meaning', 'Values', 'Default'))('header field %s', (field, _meaning, values, defaultValue) => {
    const [key] = codes(field);
    if (key === 'br') return;
    const header = (spec: string) => String(parse(spec).header[key as 'ut']);
    expect(header('rack/v1;br:us-army;army-bsm')).toBe(codes(defaultValue)[0]);
    for (const value of codes(values)) {
      expect(header(`rack/v1;br:us-army;${key}:${value};army-bsm`)).toBe(value);
    }
    // The warning for a wrong value lists what the parser accepts
    const [warning] = warningsFor(`rack/v1;br:us-army;${key}:wrong;army-bsm`);
    expect(warning).toContain(`Accepted: ${codes(values).join(', ')}.`);
  });

  it('lists every header field', () => {
    const documented = table('Field', 'Meaning', 'Values', 'Default').map(row => codes(row[0])[0]);
    expect(documented).toEqual(expect.arrayContaining(Object.keys(parse('rack/v1;br:us-army;army-bsm').header)));
  });

  const devices = table('Code', 'Device', 'Materials', 'Default', 'Count or text');

  it('lists every device', () => {
    const offered = new Set(DEVICE_CONTROLS.map((control: { type: string }) => control.type));
    expect(new Set(devices.map(row => codes(row[0])[0]))).toEqual(offered);
  });

  it.each(devices)('device %s', (code, _name, materials, defaultMaterial, detail) => {
    const [type] = codes(code);
    const draw = (device: string) => renderSpec(`rack/v1;br:us-army;[#000000=1]~${device}`);
    expect(warningsFor(`rack/v1;br:us-army;[#000000=1]~${type}${detail.startsWith('text') ? ':3' : ''}`)).toEqual([]);
    const pictures = codes(materials).map(material => draw(type + material));
    expect(new Set(pictures).size).toBe(pictures.length);
    if (defaultMaterial) expect(draw(type)).toBe(draw(type + codes(defaultMaterial)[0]));
  });

  it('gives the sizes the renderer uses', () => {
    const pixels = Object.fromEntries(table('Item', 'Pixels', 'Inches').map(([item, px]) => [item, px]));
    expect(pixels).toEqual({
      'Ribbon': `${layout.RIBBON_W} × ${layout.RIBBON_H}`,
      'Ribbon with a frame': `${layout.FRAME_W} × ${layout.FRAME_H}`,
      'Frame band': `${layout.FRAME_BAND}`,
      'Star `st`': `${layout.STAR_PERSONAL_D}`,
      'Star `stc`': `${layout.STAR_CAMPAIGN_D}`,
      'Oak leaf cluster `olc`': `${layout.OLC_SIZE}`,
      'Hourglass `hg`, height': `${layout.HOURGLASS_H}`,
      'Good Conduct clasp `knt`, height': `${layout.CLASP_H}`,
    });
    expect(SPEC).toContain(`Ribbons in a row are ${layout.RIBBON_GAP} pixels apart`);
  });

  it.each(table('Code', 'Cause', 'Example'))('error %s', (code, _cause, example) => {
    let error: unknown;
    try {
      parse(codes(example)[0]);
    } catch (e) {
      error = e;
    }
    expect(error).toBeInstanceOf(RackSpecParseError);
    expect((error as RackSpecParseError).code).toBe(codes(code)[0]);
  });

  it('has an open question for every mark', () => {
    const marks = new Set([...SPEC.matchAll(/\*\*\[(Q\d+)\]\*\*/g)].map(m => m[1]));
    const questions = new Set([...SPEC.matchAll(/^- \*\*(Q\d+)\.\*\*/gm)].map(m => m[1]));
    expect(questions).toEqual(new Set([...marks]));
  });

  it('has every section the code refers to', () => {
    const files = ['src', 'tests'].flatMap(dir =>
      readdirSync(new URL(dir, root), { recursive: true, encoding: 'utf8' })
        .filter(name => name.endsWith('.ts'))
        .map(name => `${dir}/${name}`));
    const cited = files.flatMap(file => [...read(file).matchAll(/SPEC\.md §([\d.]*\d)/g)].map(m => m[1]));
    const sections = [...SPEC.matchAll(/^#+ ([\d.]*\d)\.? /gm)].map(m => m[1]);
    expect(cited.length).toBeGreaterThan(0);
    expect(sections).toEqual(expect.arrayContaining(cited));
  });
});

describe('links', () => {
  const SITE = 'https://fossiltalk.github.io/RackSpec/';

  it.each(['README.md', 'SPEC.md', 'specifications/README.md'])('%s points at files that exist', file => {
    const targets = [...read(file).matchAll(/\]\(([^)\s]+)\)/g)].map(m => m[1].split('#')[0]).filter(Boolean);
    for (const target of targets) {
      if (target.startsWith(SITE)) {
        expect(existsSync(new URL(`docs/${target.slice(SITE.length) || 'index.html'}`, root)), target).toBe(true);
      } else if (!target.startsWith('http')) {
        expect(existsSync(new URL(target, new URL(file, root))), target).toBe(true);
      }
    }
  });
});
