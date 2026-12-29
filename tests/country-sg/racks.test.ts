// Sample racks for each service, and the same awards shuffled and put through the encoder.
// The people are invented. The order follows specifications/sg/precedence.json.
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { encode, render } from 'rackspec';

const sg = JSON.parse(readFileSync(new URL('../../collections/sg.json', import.meta.url), 'utf8'));

const racks: Record<string, string> = {
  'sg-army':
    'sg-gallantry-mil,sg-public-admin-mil-gold|sg-commendation-army,sg-long-service-mil,sg-conduct-20~stcg1|' +
    'sg-conduct-10~stcg1,sg-good-service,sg-overseas-service~num:3@l.stb1@c.num:4@r|sg-tsunami-relief,sg-covid-resilience,army-msm',
  'sg-navy':
    'sg-meritorious-mil|sg-public-admin-mil-silver,sg-commendation-navy,sg-long-service-mil|' +
    'sg-conduct-35,sg-conduct-20~stcg1,sg-conduct-10~stcg1|sg-good-service,sg-overseas-service~num:2@l.num:2@r,sg-tsunami-relief',
  'sg-af':
    'sg-public-admin-mil-bronze,sg-commendation-af|sg-distinguished-act,sg-efficiency-mil,sg-conduct-10~stcg1|' +
    'sg-good-service,sg-overseas-service~num:1@l.num:1@r,sg-overseas-nonop',
  'sg-dis':
    'sg-dso-mil|sg-public-admin-mil-gold,sg-efficiency-mil,sg-conduct-10|' +
    'sg-national-service~stcg1,sg-good-service,sg-covid-resilience',
};

// A fixed seed, so that a failure can be repeated
function shuffler(seed: number) {
  const next = () => (seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648;
  return (list: string[]) =>
    list.map((award) => ({ award, at: next() })).sort((a, b) => a.at - b.at).map(({ award }) => award);
}

describe.each(Object.entries(racks))('%s', (branch, rows) => {
  const text = `rack/v1;br:${branch};ut:service;rw:3;ra:c;${rows}`;

  it('draws the sample rack without warnings', () => {
    const warnings: string[] = [];
    expect(render(text, { collections: [sg], onWarning: (message: string) => warnings.push(message) })).toContain('<svg');
    expect(warnings).toEqual([]);
  });

  it('gives the same rack for the awards in any order', () => {
    const shuffle = shuffler(7);
    for (let i = 0; i < 200; i++) {
      const awards = shuffle(rows.split(/[|,]/));
      expect(encode({ branch, awards }, { collections: [sg] }), awards.join()).toBe(text);
    }
  });
});
