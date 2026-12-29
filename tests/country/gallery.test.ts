import { describe, it, expect, inject } from 'vitest';
import { renderSpec } from '../../src/index.js';
import { isSkipped, readCountry } from '../countries.js';

/**
 * Pictures of a country's ribbons and devices, in tests/country-<id>/gallery/. The first run on your own
 * computer makes them, and on GitHub a missing one is a failure. They cover what no record can, such as the
 * shape of a device. After an intended change, run the tests with `-u` and look at the changed files.
 */

const id = inject('country');
const PER_PICTURE = 120; // a rack's text has a limit

describe.skipIf(isSkipped(id))(`${id}: pictures`, () => {
  const file = readCountry(id);
  const branch = Object.keys(file.branches ?? {})[0];
  const picture = async (name: string, codes: string[], header: string) => {
    for (let i = 0; i < codes.length; i += PER_PICTURE) {
      const rows = codes.slice(i, i + PER_PICTURE).join(',').replace(/((?:[^,]+,){3}[^,]+),/g, '$1|');
      const svg = renderSpec(`rack/v1;br:${branch};rw:4;${header}${rows}`, { collections: id === 'us' ? [] : [file], onWarning() {} });
      const part = i === 0 ? '' : `-${i / PER_PICTURE + 1}`;
      await expect(svg).toMatchFileSnapshot(`../country-${id}/gallery/${name}${part}.svg`);
    }
  };

  it('every ribbon with its own design', async () => {
    await picture('ribbons', file.ribbons.filter(r => !r.aliasOf || r.devices).map(r => r.id), 'tx:flat;');
  });

  it('every device in every material', async () => {
    const devices = Object.entries(file.devices ?? {}).flatMap(([type, { materials = [''] }]) => materials.map(m => type + m));
    await picture('devices', devices.map(code => `[$navy-blue=1]~${code}`), 'tx:flat;');
  });
});
