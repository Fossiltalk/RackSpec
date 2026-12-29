import { readFileSync, readdirSync } from 'node:fs';
import type { Collection } from '../src/index.js';

const root = new URL('../', import.meta.url);
export const readText = (path: string) => readFileSync(new URL(path, root), 'utf8');
export const readJson = (path: string) => JSON.parse(readText(path));

/** The country files of the library, by id */
export const countryIds = (): string[] =>
  readdirSync(new URL('collections', root)).filter(name => name.endsWith('.json')).map(name => name.slice(0, -'.json'.length));

export const readCountry = (id: string): Collection => readJson(`collections/${id}.json`);

/** The made-up country in SPEC.md */
export const exampleCountry = (): Collection => JSON.parse(readText('SPEC.md').match(/```json\n([^]*?)```/)![1]!);

/** Whether a country's group is turned off with SKIP_COUNTRIES */
export const isSkipped = (id: string): boolean =>
  (process.env.SKIP_COUNTRIES ?? '').split(',').map(part => part.trim()).includes(id);

declare module 'vitest' {
  export interface ProvidedContext {
    country: string;
  }
}
