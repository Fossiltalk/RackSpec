import us from '../collections/us.json';
import type { Branch, Collection, CollectionRibbon, RegistryEntry, RegistryStripe } from './types.js';
import { DEVICE_CODES } from './device-codes.js';
import { paletteColor } from './palette.js';
import { parseStripes } from './stripes.js';

/** The built-in collection. Its ribbon and color names came before collections, so they have no prefix. */
export const US = us as Collection;

const FORMAT = 'rack-collection/v1';
const COLLECTION_ID_RE = /^[a-z0-9]+$/;
const NAME_RE = /^[a-z0-9-]+$/;
const HEX_COLOR_RE = /^#[0-9A-F]{6}$/;

/** What each part of a collection can hold */
const KEYS = {
  collection: ['format', 'id', 'name', 'colors', 'branches', 'ribbons'],
  color: ['hex', 'note'],
  branch: ['name', 'deviceStyle'],
  ribbon: ['id', 'name', 'branch', 'stripes', 'orientation', 'stars', 'authorizedDevices', 'frame', 'aliasOf', 'source', 'note'],
};

/** A collection that has been checked and is ready to draw from */
export interface LoadedCollection {
  id: string;
  colors: Map<string, string>;
  branches: Map<string, Branch>;
  ribbons: RegistryEntry[];
  /** Mistakes. A collection with any of these is not used. */
  errors: string[];
  /** Parts this version does not know, which are ignored */
  unknown: string[];
}

const isObject = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v);
const isText = (v: unknown): v is string => typeof v === 'string' && v !== '';
const isTextList = (v: unknown): v is string[] => Array.isArray(v) && v.every(isText);

/** Reads a collection file. It may come from anyone, so nothing in it is taken on trust. */
function read(file: unknown): LoadedCollection {
  const errors: string[] = [];
  const unknown: string[] = [];
  const colors = new Map<string, string>();
  const branches = new Map<string, Branch>();
  const result: LoadedCollection = { id: '', colors, branches, ribbons: [], errors, unknown };

  if (!isObject(file) || file.format !== FORMAT) {
    errors.push(`"format" must be "${FORMAT}".`);
    return result;
  }
  const { id } = file;
  if (!isText(id) || !COLLECTION_ID_RE.test(id)) {
    errors.push('"id" must be a short code made of a-z and 0-9, such as "uk".');
    return result;
  }
  result.id = id;
  const builtIn = id === US.id; // no other collection with this id can be loaded

  const checkKeys = (where: string, value: object, known: string[]) => {
    for (const key of Object.keys(value)) if (!known.includes(key)) unknown.push(`${where}: "${key}" is not known.`);
  };
  /** Names start with the collection's id, so that two collections never claim the same one */
  const checkName = (kind: string, name: unknown, prefixed = !builtIn): name is string => {
    if (!isText(name) || !NAME_RE.test(name)) {
      errors.push(`${kind} "${name}" must be made of a-z, 0-9 and -.`);
      return false;
    }
    if (prefixed && !name.startsWith(`${id}-`)) {
      errors.push(`${kind} "${name}" must start with "${id}-".`);
      return false;
    }
    return true;
  };

  checkKeys('The collection', file, KEYS.collection);
  if (!isText(file.name)) errors.push('"name" is missing.');

  if (file.colors !== undefined && !isObject(file.colors)) errors.push('"colors" must be an object.');
  for (const [name, color] of Object.entries(isObject(file.colors) ? file.colors : {})) {
    if (!checkName('Color', name)) continue;
    if (!isObject(color) || !isText(color.hex) || !HEX_COLOR_RE.test(color.hex)) {
      errors.push(`Color "${name}" needs a "hex" value written #RRGGBB in uppercase.`);
      continue;
    }
    checkKeys(`Color "${name}"`, color, KEYS.color);
    colors.set(name, color.hex);
  }

  if (file.branches !== undefined && !isObject(file.branches)) errors.push('"branches" must be an object.');
  for (const [code, branch] of Object.entries(isObject(file.branches) ? file.branches : {})) {
    // A country with one service can use its id alone
    if (code !== id && !checkName('Branch', code, true)) continue;
    if (!isObject(branch) || !isText(branch.name)) {
      errors.push(`Branch "${code}" needs a "name".`);
      continue;
    }
    checkKeys(`Branch "${code}"`, branch, KEYS.branch);
    const { deviceStyle = 'row' } = branch;
    if (deviceStyle !== 'row' && deviceStyle !== 'centered') {
      unknown.push(`Branch "${code}": deviceStyle "${deviceStyle}" is not known, so "row" is used.`);
    }
    branches.set(code, { name: branch.name, deviceStyle: deviceStyle === 'centered' ? 'centered' : 'row' });
  }

  if (!Array.isArray(file.ribbons)) {
    errors.push('"ribbons" must be a list.');
    return result;
  }
  const own = new Map<string, RegistryEntry>();
  const aliases: [entry: RegistryEntry, target: unknown][] = [];

  for (const ribbon of file.ribbons as unknown[]) {
    if (!isObject(ribbon) || !checkName('Ribbon', ribbon.id)) {
      if (!isObject(ribbon)) errors.push('Each ribbon must be an object.');
      continue;
    }
    const where = `Ribbon "${ribbon.id}"`;
    const before = errors.length;
    checkKeys(where, ribbon, KEYS.ribbon);
    if (result.ribbons.some(r => r.id === ribbon.id)) errors.push(`${where} is listed twice.`);
    if (!isText(ribbon.name)) errors.push(`${where} needs a "name".`);
    if (!isTextList(ribbon.branch) || ribbon.branch.length === 0) {
      errors.push(`${where} needs a "branch" list.`);
    } else {
      for (const code of ribbon.branch) if (!branches.has(code)) errors.push(`${where}: branch "${code}" is not in "branches".`);
    }
    if (ribbon.authorizedDevices !== undefined && !isTextList(ribbon.authorizedDevices)) {
      errors.push(`${where}: "authorizedDevices" must be a list of device codes.`);
    }

    const { aliasOf } = ribbon as unknown as CollectionRibbon;
    let artwork: Partial<RegistryEntry> = {};
    if (aliasOf === undefined) {
      artwork = readArtwork(ribbon, where);
    } else {
      for (const key of ['stripes', 'orientation', 'stars', 'frame']) {
        if (ribbon[key] !== undefined) errors.push(`${where} is an alias, so "${key}" belongs in "${aliasOf}".`);
      }
    }
    if (errors.length > before) continue;

    const entry = {
      id: ribbon.id,
      name: ribbon.name,
      branch: ribbon.branch,
      ...(ribbon.authorizedDevices !== undefined && { authorizedDevices: ribbon.authorizedDevices }),
    } as RegistryEntry;
    for (const code of entry.authorizedDevices ?? []) {
      if (!DEVICE_CODES.has(code)) unknown.push(`${where}: device "${code}" is not known.`);
    }
    if (aliasOf === undefined) {
      Object.assign(entry, artwork);
      own.set(entry.id, entry);
    } else {
      aliases.push([entry, aliasOf]);
    }
    result.ribbons.push(entry);
  }

  // An award has one artwork however many codes it has
  for (const [alias, target] of aliases) {
    const original = own.get(target as string);
    if (original) Object.assign(alias, { ...original, ...alias, aliasOf: target });
    else errors.push(`Ribbon "${alias.id}" must be an alias of a ribbon with its own artwork, not "${target}".`);
  }
  return result;

  /** Standard colors stay as names. The collection's own become hex, so that a ribbon can be drawn on its own. */
  function readArtwork(ribbon: Record<string, unknown>, where: string): Partial<RegistryEntry> {
    const resolve = (ref: string): string => {
      const name = ref.slice(1);
      if (ref.startsWith('$') && colors.has(name)) return builtIn ? ref : colors.get(name)!;
      if (ref.startsWith('$') && paletteColor(name)) return ref;
      errors.push(`${where}: color "${ref}" is not known.`);
      return '#CCCCCC';
    };
    const artwork: Partial<RegistryEntry> = {};

    if (!isText(ribbon.stripes)) {
      errors.push(`${where} needs "stripes", such as "[$white=1_#003DA5=2]".`);
    } else {
      try {
        artwork.stripes = parseStripes(ribbon.stripes, resolve).map(({ color, width }): RegistryStripe => ({ color, width }));
      } catch (e) {
        errors.push(`${where}: ${(e as Error).message}`);
      }
    }

    const { orientation, frame, stars } = ribbon;
    if (orientation === 'horizontal') artwork.orientation = orientation;
    else if (orientation !== undefined && orientation !== 'vertical') {
      unknown.push(`${where}: orientation "${orientation}" is not known, so the stripes are vertical.`);
    }
    if (frame === 'gold' || frame === 'silver') artwork.frame = frame;
    else if (frame !== undefined && frame !== 'none') unknown.push(`${where}: frame "${frame}" is not known, so it has none.`);

    if (stars !== undefined) {
      const isNumber = (v: unknown): v is number => typeof v === 'number' && v >= 0;
      if (
        isObject(stars) && isText(stars.color) && isNumber(stars.diameter) && Array.isArray(stars.at) &&
        stars.at.every(p => Array.isArray(p) && p.length === 2 && p.every(isNumber))
      ) {
        const color = HEX_COLOR_RE.test(stars.color) ? stars.color : resolve(stars.color);
        artwork.stars = { color, diameter: stars.diameter, at: stars.at as [number, number][] };
      } else {
        errors.push(`${where}: "stars" needs a color, a diameter and a list of [x, y] positions.`);
      }
    }
    return artwork;
  }
}

const loaded = new WeakMap<object, LoadedCollection>();

/** Checks a collection and gets it ready to draw from. The result is kept, so changing the file later has no effect. */
export function loadCollection(file: Collection): LoadedCollection {
  const known = isObject(file) ? loaded.get(file) : undefined;
  if (known) return known;
  const collection = read(file);
  if (collection.errors.length > 0) {
    throw new Error(`[rackspec] Collection "${collection.id}" has mistakes:\n${collection.errors.join('\n')}`);
  }
  loaded.set(file, collection);
  return collection;
}

/** Gets several collections ready, and makes sure that they are different ones */
export function loadCollections(files: Collection[]): LoadedCollection[] {
  const collections = files.map(loadCollection);
  const ids = new Set([US.id]);
  for (const { id } of collections) {
    if (ids.has(id)) throw new Error(`[rackspec] Two collections have the id "${id}".`);
    ids.add(id);
  }
  return collections;
}

/** Everything wrong with a collection file, one line each. Empty when it is ready to use. */
export function checkCollection(file: unknown): string[] {
  const { errors, unknown } = read(file);
  return [...errors, ...unknown];
}

/** Every ribbon in the built-in collection */
export const ALL_RIBBONS: RegistryEntry[] = loadCollection(US).ribbons;
