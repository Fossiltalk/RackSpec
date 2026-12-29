import { describe, inject } from 'vitest';
import { isSkipped, readCountry } from '../countries.js';
import { testBranch } from '../encoding.js';

/** The encoder, with every branch of one country */

const id = inject('country');
const file = readCountry(id);

describe.skipIf(isSkipped(id))(`${id}: encoder`, () => {
  describe.each(Object.keys(file.branches ?? {}))('%s', branch => testBranch(file, branch));
});
