import type { Collection, RegistryEntry } from './types.js';
import { type LoadedBranch, type LoadedDevice, US, loadCollection, loadCollections } from './collections.js';
import { paletteColor } from './palette.js';
import { warn } from './warnings.js';

export interface Registry {
  entries: Map<string, RegistryEntry>;
  branches: Map<string, LoadedBranch>;
  /** Devices that collections add */
  devices: Map<string, LoadedDevice>;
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
  return { entries: map, branches: new Map(), devices: new Map() };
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
  return { ...base, entries: merged };
}

/** Adds collections to a registry. Their names cannot clash, because each starts with its collection's id. */
export function addCollections(base: Registry, files: Collection[]): Registry {
  const entries = new Map(base.entries);
  const branches = new Map(base.branches);
  const devices = new Map(base.devices);
  for (const collection of loadCollections(files)) {
    for (const ribbon of collection.ribbons) entries.set(ribbon.id, ribbon);
    for (const [code, branch] of collection.branches) branches.set(code, branch);
    for (const [type, device] of collection.devices) devices.set(type, device);
  }
  return { entries, branches, devices };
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
    const { ribbons, branches, devices } = loadCollection(US);
    _defaultRegistry = { ...loadRegistry(ribbons), branches, devices };
  }
  return _defaultRegistry;
}
