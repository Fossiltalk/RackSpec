import type { AwardGroup, Collection, DeviceStack } from './types.js';
import { expandCollection, loadCollection } from './collections.js';
import { paletteColor } from './palette.js';
import { readLength } from './lengths.js';
import { RIBBON_UNITS } from './artwork.js';

/** Where a record comes from (specifications/README.md) */
export type OfficialStatus = (typeof STATUSES)[number];
const STATUSES = ['official', 'secondary', 'measured', 'unsourced'] as const;

/** Official designs, transcribed from their sources and never from a collection (specifications/README.md) */
export interface OfficialDesigns {
  dimensions: {
    unit: 'in' | 'mm';
    ribbonWidth: string;
    ribbonHeight: string;
    /** Space between ribbons in a row. A collection that sets its own needs it. */
    ribbonGap?: string;
    /** The one width that a rack can use for every ribbon, if the source allows it */
    evenWidth?: string;
    /** Width of ribbon that is woven with horizontal stripes, if it differs */
    horizontalWeaveWidth?: string;
    /** Where the sizes come from */
    source?: string;
    /** Sizes that no source gives, by name, each with the reason for the value */
    unsourced?: Record<string, string>;
    [name: string]: string | Record<string, string> | undefined;
  };
  /** The source's own color numbers or names, each with the palette or collection color that shows it */
  yarns: Record<string, OfficialColor>;
  ribbons: Record<string, OfficialRibbon>;
  /** Every device that the collection adds */
  devices?: Record<string, OfficialDevice>;
  /** Every branch with rows, groups, a device style or a ribbon size of its own */
  branches?: Record<string, OfficialBranch>;
  /** Each branch's order of precedence, written as in its collection */
  precedence?: Record<string, { source: string; order: (string | string[])[]; rightBreast?: string[] }>;
  /** Parts that nobody has compared with a source yet, each with the reason. They are not checked. */
  unrecorded?: { authorizedDevices?: string };
}

export interface OfficialColor {
  name: string;
  /** The palette or collection color that shows it */
  palette: string;
  /** The published screen color, or null if there is none */
  hex: string | null;
  /** The screen color chosen when none is published. It guards against changes, and is not official. */
  accepted?: string;
}

export interface OfficialDevice {
  status: OfficialStatus;
  source?: string;
  reason?: string;
  height?: string;
  width?: string;
  /** Materials it comes in, the usual one first */
  materials?: string[];
  /** Whether a count draws that many, as in the collection */
  count?: boolean;
  /** Where it is worn beside another device, as in the collection */
  stack?: DeviceStack;
  /** Color numbers of the parts that are the same in every material */
  colors?: string[];
}

/** How a branch wears its awards. What is left out has the usual value. */
export interface OfficialBranch {
  /** Required, unless `status` is `unsourced` and there is a `reason` */
  source?: string;
  status?: OfficialStatus;
  reason?: string;
  deviceStyle?: 'row' | 'centered';
  rowLength?: number | string;
  shortRow?: 'top' | 'bottom';
  /** How far each row sits to the viewer's right of the one below it, or to the left with a minus sign */
  rowShift?: string;
  /** Side, as the viewer sees it, where the full rows line up. `none` undoes that of the record for every branch. */
  edge?: 'left' | 'right' | 'none';
  /** Most ribbons in each upper row that stays clear of the lapel, from the top */
  lapel?: number[];
  /** Awards that are not all worn together, highest first */
  groups?: AwardGroup[];
  ribbonWidth?: string;
  ribbonHeight?: string;
  ribbonGap?: string;
  evenWidth?: string;
}

export interface OfficialRibbon {
  status: OfficialStatus;
  source?: string;
  reason?: string;
  /** Codes of the branches that wear it, or ["*"] for all. Either every record has this or none does. */
  branch?: string[];
  orientation?: 'horizontal';
  angle?: number;
  /** One run of slanted or repeating stripes */
  repeat?: string;
  /** This ribbon's width, if it is not the usual one */
  width?: string;
  frame?: 'gold' | 'silver';
  /** Devices that are part of the award, as in a rack */
  devices?: string;
  /** Device codes that may be added, in any order */
  authorizedDevices?: string[];
  stars?: { count: number; diameter: string; yarn: string };
  /** [width, color number], in the order of the collection's stripes */
  stripes?: [width: string, yarn: string][];
}

/** The record of a branch. What it leaves out comes from "*", the record that all branches share. */
export const recordOf = <T extends object>(records: Record<string, T> | undefined, code: string): T | undefined =>
  records && (records[code] || records['*']) ? { ...records['*'], ...records[code] } as T : undefined;

/** Half of the smallest step that sources use, 1/64 inch or 0.1 mm, would hide a wrong stripe. This is far below it. */
const TOLERANCE = 1e-6;

/** Every way in which a collection differs from the official designs, one line each */
export function checkDesigns(written: Collection, official: OfficialDesigns): string[] {
  const { dimensions, yarns, ribbons } = official;
  const file = expandCollection(written);
  const collection = loadCollection(written);
  const colorOf = (name: string) => collection.colors.get(name) ?? paletteColor(name);
  const problems: string[] = [];

  const length = (text: string | undefined, where: string): number => {
    const value = readLength(`${text} ${dimensions.unit}`);
    if (value === null) problems.push(`${where}: "${text}" is not a length.`);
    return value ?? NaN;
  };
  /** Two yarns can look the same on a screen, so standard colors are compared by name */
  const sameColor = (drawn: string, number: string) => {
    const name = yarns[number]?.palette;
    return name !== undefined && (drawn.startsWith('$') ? drawn === `$${name}` : drawn === colorOf(name));
  };
  const differs = (a: number, b: number) => Math.abs(a - b) > TOLERANCE;

  const inUnit = (inches: number) => Number((inches * (dimensions.unit === 'mm' ? 25.4 : 1)).toFixed(4));

  const width = length(dimensions.ribbonWidth, 'ribbonWidth');
  const height = length(dimensions.ribbonHeight, 'ribbonHeight');
  const weave = dimensions.horizontalWeaveWidth ? length(dimensions.horizontalWeaveWidth, 'horizontalWeaveWidth') : height;
  if (differs(collection.size.width, width)) problems.push(`Ribbons are ${collection.size.width} in wide, not ${width} in.`);
  if (differs(collection.size.height, height)) problems.push(`Ribbons are ${collection.size.height} in high, not ${height} in.`);

  /** A collection's own gap needs a record. One that has none, and no record, keeps the usual gap. */
  const checkGap = (where: string, drawn: number, isOwn: boolean, text?: string) => {
    if (text === undefined && isOwn) problems.push(`${where}there is no official record of the gap between ribbons ("ribbonGap").`);
    if (text !== undefined && differs(drawn, length(text, `${where}ribbonGap`))) problems.push(`${where}the gap between ribbons is ${inUnit(drawn)}, not ${text}.`);
  };
  checkGap('', collection.size.gap, file.ribbon?.gap !== undefined, dimensions.ribbonGap);

  for (const [number, yarn] of Object.entries(yarns)) {
    const hex = colorOf(yarn.palette);
    if (!hex) problems.push(`Color ${number}: there is no color "${yarn.palette}".`);
    const expected = yarn.hex ?? yarn.accepted;
    if (!expected) problems.push(`Color ${number}: it needs a published "hex", or an "accepted" screen color.`);
    else if (hex && hex !== expected) problems.push(`Color ${number}: "${yarn.palette}" is ${hex}, not ${expected}.`);
  }
  const listed = new Set(Object.values(yarns).map(yarn => yarn.palette));
  for (const name of collection.colors.keys()) if (!listed.has(name)) problems.push(`Color "${name}": there is no record of it in the official colors.`);

  // A size here would look checked without being so
  for (const name of Object.keys(dimensions)) {
    if (name.startsWith(`${collection.id}-`)) problems.push(`${name}: the size of a device belongs in "devices", not "dimensions".`);
  }
  for (const [name, reason] of Object.entries(dimensions.unsourced ?? {})) {
    if (typeof dimensions[name] !== 'string') problems.push(`"unsourced": there is no size "${name}".`);
    if (!reason) problems.push(`${name}: an unsourced size needs a reason.`);
  }
  for (const records of [ribbons, official.devices ?? {}, official.branches ?? {}]) {
    for (const [id, { status }] of Object.entries(records)) {
      if (status !== undefined && !STATUSES.includes(status)) problems.push(`${id}: the status "${status}" is not one of ${STATUSES.join(', ')}.`);
    }
  }
  const devices = official.devices ?? {};
  for (const type of collection.devices.keys()) if (!(type in devices)) problems.push(`${type}: there is no official record of this device.`);
  for (const [type, record] of Object.entries(devices)) {
    const device = collection.devices.get(type);
    if (!device) {
      problems.push(`${type}: the collection has no such device.`);
      continue;
    }
    if (record.status === 'unsourced') {
      if (!record.reason) problems.push(`${type}: an unsourced device needs a reason.`);
    } else {
      if (!record.source) problems.push(`${type}: the record has no source.`);
      if (!record.height) problems.push(`${type}: the record has no height.`);
    }
    const list = (materials: string[] = []) => materials.join(', ') || 'none';
    if (list(device.materials) !== list(record.materials)) problems.push(`${type}: the materials are ${list(device.materials)}, not ${list(record.materials)}.`);
    if (device.count !== (record.count ?? false)) problems.push(`${type}: a count ${device.count ? 'draws that many, but its record has no "count"' : 'does nothing, but its record has "count"'}.`);
    if (device.stack !== record.stack) problems.push(`${type}: it is worn ${device.stack ?? 'beside'} other devices, not ${record.stack ?? 'beside'} them.`);
    const fills = [...new Set(device.layers.flatMap(({ fill }) => fill ?? []))];
    const colors = record.colors ?? [];
    for (const fill of fills) if (!colors.some(number => sameColor(fill, number))) problems.push(`${type}: a part is ${fill}, which is not one of its official colors.`);
    for (const number of colors) if (!fills.some(fill => sameColor(fill, number))) problems.push(`${type}: no part has the color ${number}.`);
    for (const side of ['height', 'width'] as const) {
      const text = record[side];
      if (text && differs(device[side], length(text, type))) {
        problems.push(`${type}: the ${side} is ${inUnit(device[side])}, not ${text}.`);
      }
    }
  }

  for (const code of Object.keys(official.branches ?? {})) if (code !== '*' && !collection.branches.has(code)) problems.push(`${code}: the collection has no such branch.`);
  for (const [code, branch] of collection.branches) {
    const record = recordOf(official.branches, code);
    if (record?.status === 'unsourced') {
      if (!record.reason) problems.push(`${code}: an unsourced record needs a reason.`);
    } else if (record && !record.source) problems.push(`${code}: the record has no source.`);
    const style = record?.deviceStyle ?? 'row';
    if (branch.deviceStyle !== style) problems.push(`${code}: the device style is "${branch.deviceStyle}", not "${style}".`);
    const rowLength = Number(record?.rowLength ?? 3);
    const back = record?.rowShift?.startsWith('-');
    const shift = record?.rowShift ? length(record.rowShift.replace(/^-/, ''), code) * (back ? -1 : 1) : 0;
    if (branch.rowLength !== rowLength) problems.push(`${code}: a row has ${branch.rowLength} ribbons, not ${rowLength}.`);
    if (branch.shortRow !== (record?.shortRow ?? 'top')) problems.push(`${code}: the short row is at the ${branch.shortRow}, not the ${record?.shortRow ?? 'top'}.`);
    if (differs(branch.rowShift, shift)) problems.push(`${code}: rows are shifted ${inUnit(branch.rowShift)}, not ${record?.rowShift ?? 0}.`);
    if ((branch.edge ?? 'none') !== (record?.edge ?? 'none')) problems.push(`${code}: full rows ${branch.edge ? `line up on the ${branch.edge}` : 'are centered'}, but the record says ${record?.edge ?? 'nothing about an edge'}.`);
    const lapel = (rows: number[] = []) => rows.join(', ') || 'left out';
    if (lapel(branch.lapel) !== lapel(record?.lapel)) problems.push(`${code}: the rows beside the lapel are ${lapel(branch.lapel)}, not ${lapel(record?.lapel)}.`);
    const groups = (list: AwardGroup[] = []) => list.map(({ awards, most = 1 }) => `${most} of ${awards.join(', ')}`).sort();
    const [own, wanted] = [groups(branch.groups), groups(record?.groups)];
    for (const group of own) if (!wanted.includes(group)) problems.push(`${code}: there is no official record of the group ${group}.`);
    for (const group of wanted) if (!own.includes(group)) problems.push(`${code}: the collection has no group ${group}.`);
    checkGap(`${code}: `, branch.size.gap, file.branches?.[code]?.ribbon?.gap !== undefined, record?.ribbonGap);
    const evenText = record?.evenWidth ?? dimensions.evenWidth;
    const drawnEven = branch.size.evenWidth;
    if (evenText === undefined ? drawnEven !== undefined : drawnEven === undefined || differs(drawnEven, length(evenText, `${code}: evenWidth`))) {
      problems.push(`${code}: the one width for all ribbons is ${drawnEven === undefined ? 'left out' : inUnit(drawnEven)}, not ${evenText ?? 'left out'}.`);
    }
    for (const [side, text, usual] of [['width', record?.ribbonWidth, width], ['height', record?.ribbonHeight, height]] as const) {
      const wanted = text ? length(text, code) : usual;
      if (differs(branch.size[side], wanted)) problems.push(`${code}: the ribbon ${side} is ${inUnit(branch.size[side])}, not ${inUnit(wanted)}.`);
    }
  }

  const orders = official.precedence ?? {};
  for (const code of new Set([...collection.branches.keys(), ...Object.keys(orders).filter(code => code !== '*')])) {
    const drawn = file.branches?.[code]?.precedence;
    const record = recordOf(orders, code);
    if (!drawn && !record) continue;
    const right = (codes: string[] = []) => [...codes].sort().join(', ');
    if (record && right(record.rightBreast) !== right(file.branches?.[code]?.rightBreast)) {
      problems.push(`${code}: the awards on the right breast are not ${right(record.rightBreast) || 'left out'}.`);
    }
    if (!record) problems.push(`${code}: there is no official record of its order of precedence.`);
    else if (!record.source) problems.push(`${code}: the order of precedence has no source.`);
    else if (!drawn) problems.push(`${code}: the collection has no order of precedence.`);
    else {
      const at = record.order.findIndex((rank, i) => JSON.stringify(rank) !== JSON.stringify(drawn[i]));
      if (at !== -1 || drawn.length !== record.order.length) {
        const place = at === -1 ? record.order.length : at;
        problems.push(`${code}: place ${place + 1} in the order of precedence is ${JSON.stringify(drawn[place])}, not ${JSON.stringify(record.order[place])}.`);
      }
    }
  }

  // Who wears each award. A folder that records it for one records it for all.
  if (Object.values(ribbons).some(record => record.branch)) {
    const all = [...collection.branches.keys()];
    const wearers = (codes: string[]) => (codes.includes('*') ? all : [...codes]).sort().join(', ');
    const drawn = new Map(file.ribbons.map(r => [r.id, wearers(r.branch)]));
    for (const { id, aliasOf } of file.ribbons) {
      const record = ribbons[id];
      if (record?.branch) {
        if (drawn.get(id) !== wearers(record.branch)) problems.push(`${id}: it is worn by ${drawn.get(id)}, not ${wearers(record.branch)}.`);
      } else if (record || (aliasOf && drawn.get(id) !== drawn.get(aliasOf))) {
        problems.push(`${id}: there is no official record of the branches that wear it.`);
      }
    }
  }

  const own = new Map(collection.ribbons.filter(r => !r.aliasOf).map(r => [r.id, r]));
  const recorded = new Set(Object.keys(ribbons));
  for (const id of own.keys()) if (!recorded.has(id)) problems.push(`${id}: there is no official record.`);

  // A second code needs a record of its own only when its devices differ from the first one's
  const devicesOf = new Map(file.ribbons.map(r => [r.id, r.devices]));
  const checkAuthorized = !official.unrecorded?.authorizedDevices;
  const authorizedOf = new Map(file.ribbons.map(r => [r.id, checkAuthorized ? r.authorizedDevices : undefined]));
  const checkDevices = (id: string, record: OfficialRibbon) => {
    const devices = devicesOf.get(id) ?? '';
    if (devices !== (record.devices ?? '')) problems.push(`${id}: the devices are "${devices}", not "${record.devices ?? ''}".`);
    if (!checkAuthorized) return;
    const list = (codes?: string[]) => (codes ? [...codes].sort().join(', ') || 'none' : 'left out');
    const [may, wanted] = [list(authorizedOf.get(id)), list(record.authorizedDevices)];
    if (may !== wanted) problems.push(`${id}: the devices it may carry are ${may}, not ${wanted}.`);
  };
  const aliases = new Set(collection.ribbons.filter(r => r.aliasOf && (devicesOf.get(r.id) !== undefined || authorizedOf.get(r.id) !== undefined || ribbons[r.id]?.branch)).map(r => r.id));
  for (const id of aliases) if (!recorded.has(id)) problems.push(`${id}: there is no official record of its devices.`);

  for (const [id, record] of Object.entries(ribbons)) {
    if (aliases.has(id)) {
      checkDevices(id, record);
      if (!record.source) problems.push(`${id}: the record has no source.`);
      if (record.stripes) problems.push(`${id}: its stripes belong in the record of the ribbon it stands for.`);
      continue;
    }
    const ribbon = own.get(id);
    if (!ribbon) {
      problems.push(`${id}: the collection has no such ribbon.`);
      continue;
    }
    checkDevices(id, record);
    if (record.status === 'unsourced') {
      if (!record.reason) problems.push(`${id}: an unsourced design needs a reason.`);
      if (record.stripes) problems.push(`${id}: an unsourced design cannot have stripes.`);
      continue;
    }
    if (!record.source) problems.push(`${id}: the record has no source.`);
    if (!record.stripes) {
      problems.push(`${id}: the record has no stripes.`);
      continue;
    }

    const across = record.width ? length(record.width, id) : width;
    if (differs(ribbon.width ?? collection.size.width, across)) problems.push(`${id}: the width is not ${record.width ?? dimensions.ribbonWidth}.`);
    if ((ribbon.orientation ?? 'vertical') !== (record.orientation ?? 'vertical')) problems.push(`${id}: the stripes run the wrong way.`);
    if ((ribbon.angle ?? 0) !== (record.angle ?? 0)) problems.push(`${id}: the angle is ${ribbon.angle ?? 0}, not ${record.angle ?? 0}.`);
    if ((ribbon.frame ?? 'none') !== (record.frame ?? 'none')) problems.push(`${id}: the frame is ${ribbon.frame ?? 'none'}, not ${record.frame ?? 'none'}.`);

    // Without a repeat, the stripes of a slanted ribbon only have proportions
    const repeat = record.repeat ? length(record.repeat, id) : undefined;
    if (differs((ribbon.repeat ?? 0) * across, repeat ?? 0)) problems.push(`${id}: the repeat is not ${record.repeat ?? 'left out'}.`);

    const { stars } = ribbon;
    if ((stars?.at.length ?? 0) !== (record.stars?.count ?? 0)) {
      problems.push(`${id}: there are ${stars?.at.length ?? 0} woven stars, not ${record.stars?.count ?? 0}.`);
    } else if (stars && record.stars) {
      if (differs((stars.diameter / RIBBON_UNITS) * across, length(record.stars.diameter, id))) {
        problems.push(`${id}: the woven stars are not ${record.stars.diameter} across.`);
      }
      if (!sameColor(stars.color, record.stars.yarn)) problems.push(`${id}: the woven stars are ${stars.color}, not ${record.stars.yarn}.`);
    }

    const widths = record.stripes.map(([text]) => length(text, id));
    const total = widths.reduce((sum, w) => sum + w, 0);
    const span = repeat ?? (record.angle ? total : record.orientation === 'horizontal' ? weave : across);
    if (differs(total, span)) problems.push(`${id}: the official stripes add up to ${total} in, not ${span} in.`);

    if (ribbon.stripes.length !== widths.length) {
      problems.push(`${id}: there are ${ribbon.stripes.length} stripes, not ${widths.length}.`);
      continue;
    }
    const drawnTotal = ribbon.stripes.reduce((sum, s) => sum + s.width, 0);
    ribbon.stripes.forEach((stripe, i) => {
      const [text, number] = record.stripes![i]!;
      const color = yarns[number]?.palette;
      if (!sameColor(stripe.color, number)) problems.push(`${id}: stripe ${i + 1} is ${stripe.color}, not ${number}${color ? ` ($${color})` : ''}.`);
      if (differs((stripe.width / drawnTotal) * total, widths[i]!)) problems.push(`${id}: stripe ${i + 1} is not ${text} wide.`);
    });
  }
  return problems;
}
