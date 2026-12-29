import { defineConfig } from 'vitest/config';
import { countryIds } from './tests/countries.js';

/**
 * The tests run in groups, all at the same time: "shared" for the library itself, and one for each country
 * file. A new file in collections/ gets its group without a change here, and no group looks at another
 * country, so each country adds the same amount of work.
 *
 * npm test -- --project country-us         runs one group
 * SKIP_COUNTRIES=us,uk npm test            turns groups off, and the results show them as skipped
 */
const alias = {
  '#src': new URL('./src', import.meta.url).pathname,
  // What the pages in docs/ load, which only exists after a build
  './rackspec.js': new URL('./src/index.ts', import.meta.url).pathname,
};

const country = (id: string) => ({
  resolve: { alias },
  test: {
    name: `country-${id}`,
    // The second folder is for tests that only one country needs
    include: ['tests/country/*.test.ts', `tests/country-${id}/*.test.ts`],
    provide: { country: id },
  },
});

export default defineConfig({
  test: {
    projects: [
      { resolve: { alias }, test: { name: 'shared', include: ['tests/*.test.ts'] } },
      ...countryIds().map(country),
    ],
  },
});
