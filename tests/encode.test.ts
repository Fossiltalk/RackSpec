import { describe, it, expect } from 'vitest';
import { encode, render } from '../src/index.js';
import type { Award, AwardList } from '../src/index.js';
import { exampleCountry, readText } from './countries.js';
import { run, testBranch } from './encoding.js';

/** The encoder (SPEC.md §9.5). tests/country/encode.test.ts runs the first part for each country. */

const example = exampleCountry();

describe.each(Object.keys(example.branches!))('%s in the example', branch => testBranch(example, branch));

describe('the encoder', () => {
  const us = (awards: Award[], header = {}) => run({ branch: 'us-army', awards, header }, [example]);

  it('writes what the example in SPEC.md says', () => {
    const [, code, expected] = readText('SPEC.md').match(/```js\n(encode\([^]*?\);)\n\/\/ (.*)\n```/)!;
    expect(new Function('encode', `return ${code}`)(encode)).toBe(expected);
  });

  it('writes the example in README.md without warnings', () => {
    const [list] = readText('README.md').match(/\{ branch: 'us-army', awards: \[.*?\] \}/)!;
    expect(run(new Function(`return ${list}`)(), []).warnings).toEqual([]);
  });

  it('sorts a hand-checked Army list', () => {
    // DA PAM 670-1, 22-5. Two on top of rows of three, and the unit awards on the right.
    const { main, right } = us([
      'army-osr', 'army-muc', 'army-ndsm', 'army-aam', 'nato-medal', 'army-puc', 'army-gcm', 'army-ss', 'army-asr', 'army-ph',
    ]);
    expect(main).toEqual([['army-ss', 'army-ph'], ['army-aam', 'army-gcm', 'army-ndsm'], ['army-asr', 'army-osr', 'nato-medal']]);
    expect(right).toEqual([['army-puc', 'army-muc']]);
  });

  it('takes devices as text or as a list', () => {
    expect(us(['army-bsm~olcb1.vd']).text).toBe(us([{ ribbon: 'army-bsm', devices: ['olcb1', 'vd'] }]).text);
    expect(us([{ ribbon: 'army-bsm' }, { ribbon: 'army-ph', devices: [] }]).main).toEqual([['army-bsm', 'army-ph']]);
  });

  it('writes the other header fields', () => {
    expect(us(['army-bsm'], { ut: 'dress', ra: 'tr', rw: 4, tx: 'flat', sp: undefined }).text)
      .toBe('rack/v1;br:us-army;ut:dress;rw:4;ra:tr;tx:flat;army-bsm');
    expect(us(['army-bsm'], { ut: 'x;army-ph' }).warnings).toContain('INVALID_FIELD_VALUE');
    expect(us(['army-bsm'], { ut: 'x;army-ph' }).main).toEqual([['army-bsm']]);
  });

  it('knows two codes for one award, and the classes of an order apart', () => {
    expect(us(['army-bsm', 'bronze-star']).warnings).toEqual(['DUPLICATE_AWARD']);
    expect(run({ branch: 'ex-navy', awards: ['ex-merit', 'ex-navy-merit'] }, [example]).warnings).toContain('DUPLICATE_AWARD');
    expect(run({ branch: 'ex-navy', awards: ['ex-merit', 'ex-merit-1'] }, [example]).warnings).not.toContain('DUPLICATE_AWARD');
    expect(us(['x-a', 'x-a']).warnings).toEqual(['UNKNOWN_RIBBON', 'UNKNOWN_RIBBON', 'DUPLICATE_AWARD']);
  });

  it('keeps unit awards in the main rows when there is nothing else', () => {
    expect(us(['army-muc', 'army-puc'])).toMatchObject({ main: [['army-puc', 'army-muc']], right: [], warnings: ['DISPLAY'] });
  });

  it('works for a branch that no collection has', () => {
    expect(run({ branch: 'zz-army', awards: ['army-ph', 'army-bsm'] }, [])).toMatchObject({
      main: [['army-ph', 'army-bsm']], warnings: ['NO_PRECEDENCE'],
    });
  });

  it.each<[string, AwardList, string]>([
    ['no awards', { branch: 'us-army', awards: [] }, 'EMPTY_ROW_BLOCK'],
    ['no branch', { branch: '', awards: ['army-bsm'] }, 'MISSING_BR'],
    ['a branch with a separator', { branch: 'us-army;army-ph', awards: ['army-bsm'] }, 'MISSING_BR'],
    ['two awards in one', { branch: 'us-army', awards: ['army-bsm,army-ph'] }, 'INVALID_SLUG_CHARS'],
    ['a separator in a device', { branch: 'us-army', awards: [{ ribbon: 'army-bsm', devices: ['vd|army-ph'] }] }, 'INVALID_SLUG_CHARS'],
    ['an empty award', { branch: 'us-army', awards: [' '] }, 'INVALID_SLUG_CHARS'],
    ['devices without an award', { branch: 'us-army', awards: ['~vd'] }, 'INVALID_SLUG_CHARS'],
    ['a header field', { branch: 'us-army', awards: ['tx:flat'] }, 'INVALID_SLUG_CHARS'],
    ['an award that is not text', { branch: 'us-army', awards: [{} as Award] }, 'INVALID_SLUG_CHARS'],
    ['broken stripes', { branch: 'us-army', awards: ['[$white]'] }, 'INVALID_STRIPE'],
  ])('refuses %s', (_, list, code) => {
    expect(() => encode(list, { onWarning() {} })).toThrow(expect.objectContaining({ code }));
  });

  it('draws a list the same as its text, and warns once', () => {
    const list = { branch: 'us-army', awards: ['army-ph', 'army-bsm', 'x-nope', 'army-puc'] };
    const warnings: string[] = [];
    const svg = render(list, { onWarning: (_, code) => warnings.push(code) });
    expect(svg).toBe(render(encode(list, { onWarning() {} }), { onWarning() {} }));
    expect(warnings).toEqual(['UNKNOWN_RIBBON']);
  });

  it('draws a list that gives other warnings', () => {
    const codes: string[] = [];
    render({ branch: 'us-navy', awards: ['army-ph', 'army-ph'] }, { onWarning: (_, code) => codes.push(code) });
    expect(codes).toEqual(['DUPLICATE_AWARD', 'NO_PRECEDENCE']);
  });

  it('gives the same rack as sorting an unsorted text when it is drawn', () => {
    const awards = ['army-ndsm', 'army-puc', 'army-ph', 'army-bsm~vd', 'army-gcm'];
    const text = `rack/v1;br:us-army;${awards.join(',')}`;
    expect(render(text, { arrange: true })).toBe(render({ branch: 'us-army', awards }));
  });
});
