// The awards of each sample rack, shuffled and put through the encoder, must give that rack again.
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { encode, render } from 'rackspec';

const sg = JSON.parse(readFileSync(new URL('../../collections/sg.json', import.meta.url), 'utf8'));
const samples: { name: string; rack: string }[] = sg.samples;

// A fixed seed, so that a failure can be repeated
function shuffler(seed: number) {
  const next = () => (seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648;
  return (list: string[]) =>
    list.map((award) => ({ award, at: next() })).sort((a, b) => a.at - b.at).map(({ award }) => award);
}

it('has a sample for every service', () => {
  expect(samples.map(({ rack }) => rack.match(/br:([^;]+)/)?.[1]).sort()).toEqual(Object.keys(sg.branches).sort());
});

describe.each(samples)('$name', ({ rack }) => {
  const branch = rack.match(/br:([^;]+)/)![1];
  const rows = rack.slice(rack.lastIndexOf(';') + 1);

  it('is drawn without warnings', () => {
    const warnings: string[] = [];
    expect(render(rack, { collections: [sg], onWarning: (message: string) => warnings.push(message) })).toContain('<svg');
    expect(warnings).toEqual([]);
  });

  it('is what the encoder makes of its awards in any order', () => {
    const shuffle = shuffler(7);
    for (let i = 0; i < 200; i++) {
      const awards = shuffle(rows.split(/[|,]/));
      expect(encode({ branch, awards }, { collections: [sg] }), awards.join()).toBe(rack);
    }
  });
});
