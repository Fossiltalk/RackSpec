import { describe, it, expect, vi, afterEach } from 'vitest';
import { parse } from '../src/parser.js';
import { renderSpec } from '../src/index.js';
import { getDefaultRegistry, resolveStripeColor } from '../src/registry.js';

/**
 * Faults that are confirmed but not fixed yet. `it.fails` passes while the fault exists
 * and fails once it is fixed; change it to a plain `it` at that point.
 */
const { entries } = getDefaultRegistry();

function artwork(id: string): string {
  const { stripes } = entries.get(id)!;
  const total = stripes.reduce((sum, s) => sum + s.width, 0);
  return stripes.map(s => `${resolveStripeColor(s.color)} ${(s.width / total).toFixed(4)}`).join(' | ');
}

describe('known faults — ribbon codes', () => {
  afterEach(() => vi.restoreAllMocks());

  it.fails.each([
    ['army-msm', 'meritorious-service'],
    ['army-afrm', 'armed-forces-reserve'],
    ['army-mfo', 'mfo-medal'],
  ])('%s and %s are one award and should look the same', (a, b) => {
    expect(artwork(a)).toBe(artwork(b));
  });

  it.fails('warns about a device the ribbon does not authorize', () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    renderSpec('rack/v1;br:us-army;army-ph~stcb2');
    expect(warn).toHaveBeenCalled();
  });

  it.fails('reports a third row block instead of dropping it', () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    parse('rack/v1;br:us-army;army-ph;army-puc;army-muc');
    expect(warn).toHaveBeenCalled();
  });

  it.fails('accepts a space after a semicolon', () => {
    expect(parse('rack/v1; br:us-army;army-ph').header.br).toBe('us-army');
  });
});
