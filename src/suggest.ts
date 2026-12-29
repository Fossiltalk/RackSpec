import type { RegistryEntry } from './types.js';

/** Most typos in a suggestion, as a share of the longer code's length */
const MAX_DISTANCE = 0.34;

/** Number of typos between two strings: added, missing, wrong or swapped characters. */
function editDistance(a: string, b: string): number {
  const d = Array.from({ length: a.length + 1 }, (_, i) =>
    Array.from({ length: b.length + 1 }, (_, j) => (i === 0 ? j : j === 0 ? i : 0)));
  for (let i = 1; i <= a.length; i++) {
    for (let j = 1; j <= b.length; j++) {
      d[i][j] = Math.min(d[i][j - 1] + 1, d[i - 1][j] + 1, d[i - 1][j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
      if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) {
        d[i][j] = Math.min(d[i][j], d[i - 2][j - 2] + 1);
      }
    }
  }
  return d[a.length][b.length];
}

const slugify = (name: string) =>
  name.toLowerCase().replace(/\(.*?\)/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');

/** "army-bsm" without its branch "us-army", or "uk-mc" without its country */
function withoutBranch({ id, branch }: RegistryEntry): string {
  const prefixes = branch.flatMap(code => [`${code}-`, `${code.split('-')[0]}-`, `${code.split('-').slice(1).join('-')}-`]);
  const prefix = prefixes.find(p => p !== '-' && id.startsWith(p));
  return prefix ? id.slice(prefix.length) : id;
}

/** Find the ribbon code most likely meant by an unknown one, or null if nothing is close. */
export function suggestRibbon(id: string, entries: Iterable<RegistryEntry>, branch: string): string | null {
  let best: { id: string; score: number } | null = null;
  for (const entry of entries) {
    // Compare with the code, the code without its branch ("bsm"), and the award's name
    const forms = [entry.id, withoutBranch(entry), slugify(entry.name)];
    const distance = Math.min(...forms.map(f => {
      const longest = Math.max(id.length, f.length);
      // Each missing character is a typo, so very different lengths need no comparison
      const tooFar = Math.abs(id.length - f.length) / longest > MAX_DISTANCE;
      return tooFar ? Infinity : editDistance(id, f) / longest;
    }));
    // On a tie, prefer a ribbon worn by this branch
    const score = distance + (entry.branch.includes(branch) ? 0 : 0.05);
    if (distance <= MAX_DISTANCE && (!best || score < best.score)) best = { id: entry.id, score };
  }
  return best?.id ?? null;
}
