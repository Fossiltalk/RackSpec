import us from '../collections/us.json';
import type { AwardGroup, Collection, CollectionRibbon, DeviceStack, DeviceStyle, DeviceToken, Material, RegistryEntry, RegistryStripe } from './types.js';
import { materialDevicePattern, parseDecorationList } from './decorations.js';
import { DEVICE_CODES } from './device-codes.js';
import { readLength } from './lengths.js';
import { paletteColor } from './palette.js';
import { MAX_BANDS, parseStripes } from './stripes.js';
import { withWarnings } from './warnings.js';

/** The built-in collection. Its ribbon and color names came before collections, so they have no prefix. */
export const US = us as Collection;

const FORMAT = 'rack-collection/v1';
const COLLECTION_ID_RE = /^[a-z0-9]+$/;
const NAME_RE = /^[a-z0-9-]+$/;
const HEX_COLOR_RE = /^#[0-9A-F]{6}$/;

/** What each part of a collection can hold */
const KEYS = {
  collection: ['format', 'id', 'name', 'ribbon', 'colors', 'branches', 'everyBranch', 'devices', 'ribbons', 'samples'],
  sample: ['name', 'rack', 'note'],
  size: ['width', 'height', 'gap', 'evenWidth'],
  color: ['hex', 'note'],
  branch: ['name', 'deviceStyle', 'ribbon', 'rows', 'precedence', 'rightBreast', 'groups'],
  group: ['name', 'awards', 'most'],
  rows: ['length', 'short', 'shift', 'edge', 'lapel'],
  device: ['name', 'height', 'box', 'layers', 'materials', 'count', 'stack', 'source', 'note'],
  layer: ['path', 'fill'],
  ribbon: [
    'id', 'name', 'branch', 'stripes', 'orientation', 'angle', 'repeat', 'width', 'stars', 'devices', 'authorizedDevices', 'frame', 'aliasOf',
    'source', 'note',
  ],
};

/** In inches */
export interface Size {
  width: number;
  height: number;
  gap: number;
  /** Width of every ribbon in a rack that asks for one width */
  evenWidth?: number;
}
export const US_SIZE: Size = { width: 11 / 8, height: 3 / 8, gap: 1 / 48 };
/** Sizes outside these are taken for mistakes */
const LIMITS: Record<keyof Size, [least: number, most: number]> = { width: [0.4, 3], height: [0.15, 1.5], gap: [0, 0.5], evenWidth: [0.4, 3] };
const DEVICE_LIMITS: [number, number] = [0.05, 1.5];
const MOST_SHIFT = 0.5;

export interface LoadedBranch {
  name: string;
  deviceStyle: DeviceStyle;
  size: Size;
  /** How far each main row sits to the right of the one below it, in inches */
  rowShift: number;
  /** Side where full main rows line up. Without one, they are centered. */
  edge?: 'left' | 'right';
  shortRow: 'top' | 'bottom';
  rowLength: number;
  /** Most ribbons in each upper row of a rack that stays clear of the lapel, from the top */
  lapel: number[];
  groups: Required<AwardGroup>[];
  rightBreast: Set<string>;
  /** Rank of each listed ribbon code, 0 for the highest */
  precedence?: Map<string, number>;
  collection: string;
}

export interface LoadedDevice {
  /** In inches */
  width: number;
  height: number;
  box: [number, number];
  layers: { path: string; fill?: string }[];
  materials: Material[];
  count: boolean;
  stack?: DeviceStack;
}

const DEVICE_TYPE_RE = /^[a-z0-9]+-[a-z]+$/;
/** Only what a path's drawing commands are made of */
const PATH_RE = /^[Mm][MLHVCSQTAZmlhvcsqtaz0-9eE\s,.+-]*$/;
const MAX_PATH = 5000;
const MAX_LAYERS = 10;
const STACKS: DeviceStack[] = ['above', 'below', 'behind', 'front'];
const MATERIALS: Material[] = ['b', 's', 'g', 'w'];

/** A collection that has been checked and is ready to draw from */
export interface LoadedCollection {
  id: string;
  colors: Map<string, string>;
  size: Size;
  branches: Map<string, LoadedBranch>;
  devices: Map<string, LoadedDevice>;
  ribbons: RegistryEntry[];
  /** Mistakes. A collection with any of these is not used. */
  errors: string[];
  /** Parts this version does not know, which are ignored */
  unknown: string[];
}

const isObject = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v);
const isText = (v: unknown): v is string => typeof v === 'string' && v !== '';
const isRowLength = (v: unknown): v is number => Number.isInteger(v) && (v as number) >= 1 && (v as number) <= 10;
const isTextList = (v: unknown): v is string[] => Array.isArray(v) && v.every(isText);

/** Stands for all of a collection's branches in a ribbon's `branch` */
const EVERY_BRANCH = '*';

/**
 * The same collection with what its branches share written out in each one: `everyBranch`, and "*" in a ribbon's
 * `branch`. What a branch sets itself comes before what is shared.
 */
export function expandCollection(file: Collection): Collection {
  if (!isObject(file)) return file;
  const { everyBranch, ...rest } = file;
  const { branches, ribbons } = rest;
  if (isObject(branches) && isObject(everyBranch)) {
    rest.branches = Object.fromEntries(Object.entries(branches).map(([code, branch]) => [code, isObject(branch) ? { ...everyBranch, ...branch } : branch]));
  }
  if (isObject(branches) && Array.isArray(ribbons)) {
    const all = Object.keys(branches);
    const isEvery = (ribbon: CollectionRibbon) => isObject(ribbon) && Array.isArray(ribbon.branch) && ribbon.branch.includes(EVERY_BRANCH);
    rest.ribbons = ribbons.map(ribbon => (isEvery(ribbon) ? { ...ribbon, branch: all } : ribbon));
  }
  return rest as Collection;
}

/** Reads a collection file. It may come from anyone, so nothing in it is taken on trust. */
function read(written: unknown): LoadedCollection {
  const file: unknown = expandCollection(written as Collection);
  const errors: string[] = [];
  const unknown: string[] = [];
  const colors = new Map<string, string>();
  const branches = new Map<string, LoadedBranch>();
  const devices = new Map<string, LoadedDevice>();
  const result: LoadedCollection = { id: '', colors, size: US_SIZE, branches, devices, ribbons: [], errors, unknown };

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

  const checkLength = (where: string, text: unknown, [least, most]: [number, number]): number => {
    const value = readLength(text);
    if (value === null) errors.push(`${where} must be a length such as "32 mm" or "1 3/8 in".`);
    else if (value < least || value > most) errors.push(`${where} must be from ${least} to ${most} inches.`);
    return value ?? 0;
  };
  const readSize = (where: string, size: unknown, base: Size): Size => {
    if (size === undefined) return base;
    if (!isObject(size)) {
      errors.push(`${where} must be an object.`);
      return base;
    }
    checkKeys(where, size, KEYS.size);
    const read = <K extends keyof Size>(key: K) => (size[key] === undefined ? base[key] : checkLength(`${where}: "${key}"`, size[key], LIMITS[key]));
    return { width: read('width'), height: read('height'), gap: read('gap'), evenWidth: read('evenWidth') };
  };
  const readRows = (where: string, rows: unknown = {}): Pick<LoadedBranch, 'rowShift' | 'edge' | 'shortRow' | 'rowLength' | 'lapel'> => {
    if (!isObject(rows)) {
      errors.push(`${where} must be an object.`);
      return { rowShift: 0, shortRow: 'top', rowLength: 3, lapel: [] };
    }
    checkKeys(where, rows, KEYS.rows);
    const { length = 3, short = 'top', shift = '0 in', edge, lapel = [] } = rows;
    if (!isRowLength(length)) {
      errors.push(`${where}: "length" must be a whole number from 1 to 10.`);
    }
    if (!Array.isArray(lapel) || lapel.length > 10 || !lapel.every(isRowLength)) {
      errors.push(`${where}: "lapel" must be a list of at most 10 whole numbers from 1 to 10.`);
    }
    if (short !== 'top' && short !== 'bottom') unknown.push(`${where}: short "${short}" is not known, so "top" is used.`);
    if (edge !== undefined && edge !== 'left' && edge !== 'right') unknown.push(`${where}: edge "${edge}" is not known, so rows are centered.`);
    const back = isText(shift) && shift.startsWith('-');
    const rowShift = checkLength(`${where}: "shift"`, back ? (shift as string).slice(1) : shift, [0, MOST_SHIFT]) * (back ? -1 : 1);
    return { rowShift, edge: edge === 'left' || edge === 'right' ? edge : undefined, shortRow: short === 'bottom' ? 'bottom' : 'top', rowLength: length as number, lapel: lapel as number[] };
  };
  /** Standard colors stay as names. The collection's own become hex, so that a ribbon can be drawn on its own. */
  const resolveColor = (where: string) => (ref: string): string => {
    const name = ref.slice(1);
    if (HEX_COLOR_RE.test(ref)) return ref;
    if (ref.startsWith('$') && colors.has(name)) return builtIn ? ref : colors.get(name)!;
    if (ref.startsWith('$') && paletteColor(name)) return ref;
    errors.push(`${where}: color "${ref}" is not known.`);
    return '#CCCCCC';
  };

  checkKeys('The collection', file, KEYS.collection);
  if (!isText(file.name)) errors.push('"name" is missing.');
  result.size = readSize('"ribbon"', file.ribbon, US_SIZE);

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

  const { everyBranch, samples = [] } = written as Record<string, unknown>;
  if (everyBranch !== undefined && !isObject(everyBranch)) errors.push('"everyBranch" must be an object.');
  else if (everyBranch) checkKeys('"everyBranch"', everyBranch, KEYS.branch.filter(key => key !== 'name'));

  if (file.branches !== undefined && !isObject(file.branches)) errors.push('"branches" must be an object.');
  for (const [code, branch] of Object.entries(isObject(file.branches) ? file.branches : {})) {
    // A country with one service can use its id alone
    if (code !== id && !checkName('Branch', code, true)) continue;
    if (!isObject(branch) || !isText(branch.name)) {
      errors.push(`Branch "${code}" needs a "name".`);
      continue;
    }
    // What it has from "everyBranch" was reported there
    checkKeys(`Branch "${code}"`, (written as { branches: Record<string, object> }).branches[code]!, KEYS.branch);
    const { deviceStyle = 'row' } = branch;
    if (deviceStyle !== 'row' && deviceStyle !== 'centered') {
      unknown.push(`Branch "${code}": deviceStyle "${deviceStyle}" is not known, so "row" is used.`);
    }
    branches.set(code, {
      name: branch.name,
      deviceStyle: deviceStyle === 'centered' ? 'centered' : 'row',
      size: readSize(`Branch "${code}": "ribbon"`, branch.ribbon, result.size),
      rightBreast: new Set(),
      groups: [],
      ...readRows(`Branch "${code}": "rows"`, branch.rows),
      collection: id,
    });
  }

  if (file.devices !== undefined && !isObject(file.devices)) errors.push('"devices" must be an object.');
  for (const [type, device] of Object.entries(isObject(file.devices) ? file.devices : {})) {
    if (!checkName('Device', type)) continue;
    const where = `Device "${type}"`;
    if (!DEVICE_TYPE_RE.test(type)) errors.push(`${where} must be "${id}-" and then only a-z.`);
    if (!isObject(device) || !isText(device.name)) {
      errors.push(`${where} needs a "name".`);
      continue;
    }
    checkKeys(where, device, KEYS.device);
    const { box, layers, materials = [] } = device;
    if (!Array.isArray(box) || box.length !== 2 || !box.every(n => typeof n === 'number' && n > 0 && n <= 10_000)) {
      errors.push(`${where} needs a "box", the width and height that its paths are drawn in.`);
      continue;
    }
    if (device.stack !== undefined && !STACKS.includes(device.stack as DeviceStack)) {
      unknown.push(`${where}: stack "${device.stack}" is not known, so it goes beside other devices.`);
    }
    if (!Array.isArray(materials) || !materials.every(m => MATERIALS.includes(m))) {
      errors.push(`${where}: "materials" must be a list of ${MATERIALS.join(', ')}.`);
      continue;
    }
    if (!Array.isArray(layers) || layers.length === 0 || layers.length > MAX_LAYERS) {
      errors.push(`${where} needs "layers", a list of up to ${MAX_LAYERS} paths.`);
      continue;
    }
    const height = checkLength(`${where}: "height"`, device.height, DEVICE_LIMITS);
    const width = (height * box[0]) / box[1];
    if (width > DEVICE_LIMITS[1]) errors.push(`${where} is more than ${DEVICE_LIMITS[1]} inches wide.`);
    devices.set(type, {
      width,
      height,
      box: [box[0], box[1]],
      materials,
      count: device.count === true,
      ...(STACKS.includes(device.stack as DeviceStack) && { stack: device.stack as DeviceStack }),
      layers: layers.map((layer: unknown) => {
        if (!isObject(layer) || !isText(layer.path) || layer.path.length > MAX_PATH || !PATH_RE.test(layer.path)) {
          errors.push(`${where}: each layer needs a "path" of SVG path commands, up to ${MAX_PATH} characters.`);
          return { path: '' };
        }
        checkKeys(where, layer, KEYS.layer);
        if (layer.fill === undefined && materials.length === 0) errors.push(`${where} has no "materials", so each layer needs a "fill".`);
        return { path: layer.path, ...(layer.fill !== undefined && { fill: resolveColor(where)(String(layer.fill)) }) };
      }),
    });
  }
  for (const [type, { materials }] of devices) {
    const clash = materials.find(m => devices.has(type + m));
    if (clash) errors.push(`Device "${type}${clash}" reads the same as "${type}" with the material "${clash}".`);
  }

  const materialDevice = materialDevicePattern([devices]);
  /** Devices that are part of an award, written as in a rack */
  const readDevices = (where: string, text: unknown): DeviceToken[] => {
    if (typeof text !== 'string') {
      errors.push(`${where}: "devices" must be text, such as "ros.vd".`);
      return [];
    }
    const read = withWarnings(() => {}, () => parseDecorationList(text, materialDevice));
    for (const part of read.unknown) errors.push(`${where}: device "${part}" cannot be read.`);
    return read.decorations.flatMap(d => {
      if (d.kind === 'flag') {
        errors.push(`${where}: "devices" cannot hold a frame. Use "frame".`);
        return [];
      }
      if (!DEVICE_CODES.has(d.typeCode) && !devices.has(d.typeCode)) {
        unknown.push(`${where}: device "${d.typeCode}" is not known.`);
        return [];
      }
      return [d];
    });
  };

  if (!Array.isArray(samples)) errors.push('"samples" must be a list.');
  for (const sample of Array.isArray(samples) ? samples as unknown[] : []) {
    if (!isObject(sample) || !isText(sample.name) || !isText(sample.rack)) {
      errors.push('Each of "samples" needs a "name" and a "rack".');
      continue;
    }
    const where = `Sample "${sample.name}"`;
    checkKeys(where, sample, KEYS.sample);
    const br = /^rack\/v1;(?:[^;]*;)*?\s*br:([^;]*);/.exec(sample.rack)?.[1]?.trim();
    if (!br || !branches.has(br)) errors.push(`${where}: its "rack" must start with "rack/v1;" and have a "br" of this collection.`);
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
      for (const key of ['stripes', 'orientation', 'angle', 'repeat', 'width', 'stars', 'frame']) {
        if (ribbon[key] !== undefined) errors.push(`${where} is an alias, so "${key}" belongs in "${aliasOf}".`);
      }
    }
    const ownDevices = ribbon.devices === undefined ? undefined : readDevices(where, ribbon.devices);
    if (errors.length > before) continue;

    const entry = {
      id: ribbon.id,
      name: ribbon.name,
      branch: ribbon.branch,
      collection: id,
      ...(ribbon.authorizedDevices !== undefined && { authorizedDevices: ribbon.authorizedDevices }),
      ...(ownDevices && { devices: ownDevices }),
    } as RegistryEntry;
    for (const code of entry.authorizedDevices ?? []) {
      if (!DEVICE_CODES.has(code) && !devices.has(code)) unknown.push(`${where}: device "${code}" is not known.`);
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

  const codes = new Set(result.ribbons.map(r => r.id)).add('*');
  for (const [code, branch] of branches) {
    const { precedence, rightBreast = [], groups = [] } = (file.branches as Record<string, Record<string, unknown>>)[code]!;
    if (!isTextList(rightBreast)) {
      errors.push(`Branch "${code}": "rightBreast" must be a list of ribbon codes.`);
    } else {
      for (const award of rightBreast) {
        if (!codes.has(award) || award === '*') errors.push(`Branch "${code}": "rightBreast": there is no ribbon "${award}".`);
      }
      branch.rightBreast = new Set(rightBreast);
    }
    if (!Array.isArray(groups)) errors.push(`Branch "${code}": "groups" must be a list.`);
    for (const group of Array.isArray(groups) ? groups as unknown[] : []) {
      if (!isObject(group) || !isText(group.name) || !isTextList(group.awards)) {
        errors.push(`Branch "${code}": each of "groups" needs a "name" and a list of "awards".`);
        continue;
      }
      const { name, awards, most = 1 } = group;
      const where = `Branch "${code}": group "${name}"`;
      checkKeys(where, group, KEYS.group);
      for (const award of awards) if (!codes.has(award) || award === '*') errors.push(`${where}: there is no ribbon "${award}".`);
      if (new Set(awards).size < awards.length) errors.push(`${where} has an award twice.`);
      // A group that can be worn whole has no rule in it
      if (!Number.isInteger(most) || (most as number) < 1 || (most as number) >= awards.length) {
        errors.push(`${where}: "most" must be a whole number from 1 to one less than the number of its awards.`);
      }
      branch.groups.push({ name, awards, most: most as number });
    }
    if (precedence === undefined) continue;
    const where = `Branch "${code}": "precedence"`;
    if (!Array.isArray(precedence) || !precedence.every(rank => isText(rank) || isTextList(rank))) {
      errors.push(`${where} must be a list of ribbon codes, or of lists of them.`);
      continue;
    }
    branch.precedence = new Map();
    for (const [rank, awards] of precedence.entries()) {
      for (const award of [awards].flat()) {
        if (!codes.has(award)) errors.push(`${where}: there is no ribbon "${award}".`);
        if (branch.precedence.has(award)) errors.push(`${where} has "${award}" twice.`);
        branch.precedence.set(award, rank);
      }
    }
  }
  return result;

  function readArtwork(ribbon: Record<string, unknown>, where: string): Partial<RegistryEntry> {
    const resolve = resolveColor(where);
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

    const { orientation, angle, repeat, width, frame, stars } = ribbon;
    if (width !== undefined) artwork.width = checkLength(`${where}: "width"`, width, LIMITS.width);
    if (angle !== undefined) {
      if (typeof angle !== 'number' || !(Math.abs(angle) < 90)) errors.push(`${where}: "angle" must be a number of degrees between -90 and 90.`);
      else if (orientation !== undefined) errors.push(`${where}: use "angle" or "orientation", not both.`);
      else if (angle !== 0) artwork.angle = angle;
    }
    if (repeat !== undefined) {
      const across = artwork.width ?? result.size.width;
      artwork.repeat = checkLength(`${where}: "repeat"`, repeat, [0.02, LIMITS.width[1]]) / across;
      // Twice the width is as far as stripes at any angle can reach
      if (((artwork.stripes?.length ?? 0) * 2) / artwork.repeat > MAX_BANDS) errors.push(`${where} has too many stripes to repeat.`);
    }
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
        const color = resolve(stars.color);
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
