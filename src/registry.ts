import type { Branch, Collection, RegistryEntry } from './types.js';
import { US, loadCollection, loadCollections } from './collections.js';
import { paletteColor } from './palette.js';
import { warn } from './warnings.js';

export interface Registry {
  entries: Map<string, RegistryEntry>;
  branches: Map<string, Branch>;
}

// ─── Load / merge ─────────────────────────────────────────────────────────────

export function loadRegistry(entries: RegistryEntry[]): Registry {
  const map = new Map<string, RegistryEntry>();
  for (const entry of entries) {
    if (!entry.id || !entry.name || !entry.branch || !entry.stripes) {
      warn('INVALID_REGISTRY_ENTRY', `Registry entry missing required fields — skipping: ${JSON.stringify(entry)}`);
      continue;
    }
    if (map.has(entry.id)) {
      throw new Error(`[rackspec] Duplicate registry ID "${entry.id}". Registry load aborted.`);
    }
    map.set(entry.id, entry);
  }
  return { entries: map, branches: new Map() };
}

export function mergeRegistry(base: Registry, overrides: RegistryEntry[]): Registry {
  const merged = new Map(base.entries);
  for (const entry of overrides) {
    if (!entry.id || !entry.name || !entry.branch || !entry.stripes) {
      warn('INVALID_REGISTRY_ENTRY', `Override registry entry missing required fields — skipping: ${JSON.stringify(entry)}`);
      continue;
    }
    merged.set(entry.id, entry);
  }
  return { entries: merged, branches: base.branches };
}

/** Adds collections to a registry. Their names cannot clash, because each starts with its collection's id. */
export function addCollections(base: Registry, files: Collection[]): Registry {
  const entries = new Map(base.entries);
  const branches = new Map(base.branches);
  for (const { ribbons, branches: added } of loadCollections(files)) {
    for (const ribbon of ribbons) entries.set(ribbon.id, ribbon);
    for (const [code, branch] of added) branches.set(code, branch);
  }
  return { entries, branches };
}

export function resolveSlug(registry: Registry, id: string): RegistryEntry | null {
  return registry.entries.get(id) ?? null;
}

// ─── Stripe color resolution ──────────────────────────────────────────────────

const HEX_COLOR_RE = /^#[0-9A-Fa-f]{6}$/;

/**
 * Resolves a stripe color string ($palette-name or #RRGGBB) to a hex value. Anything else
 * becomes gray, because the result is written into the SVG as it is.
 */
export function resolveStripeColor(color: string): string {
  const name = String(color);
  const hex = name.startsWith('$') ? paletteColor(name.slice(1)) : name;
  if (hex !== undefined && HEX_COLOR_RE.test(hex)) return hex;
  warn('UNKNOWN_COLOR', `Unknown color "${name}" in a ribbon, so #CCCCCC is used. Colors are #RRGGBB or a palette name such as $white.`);
  return '#CCCCCC';
}

// ─── Default registry singleton ───────────────────────────────────────────────

let _defaultRegistry: Registry | null = null;

export function getDefaultRegistry(): Registry {
  if (!_defaultRegistry) {
    const { ribbons, branches } = loadCollection(US);
    _defaultRegistry = { ...loadRegistry(ribbons), branches };
  }
  return _defaultRegistry;
}
