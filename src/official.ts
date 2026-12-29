import type { Collection } from './types.js';
import { loadCollection } from './collections.js';
import { paletteColor } from './palette.js';
import { readLength } from './lengths.js';
import { RIBBON_UNITS } from './artwork.js';

/** Official designs, transcribed from their sources and never from a collection (specifications/README.md) */
export interface OfficialDesigns {
  dimensions: {
    unit: 'in' | 'mm';
    ribbonWidth: string;
    ribbonHeight: string;
    /** Width of ribbon that is woven with horizontal stripes, if it differs */
    horizontalWeaveWidth?: string;
    [name: string]: string | undefined;
  };
  /** The source's own color numbers or names, each with the palette or collection color that shows it */
  yarns: Record<string, { name: string; palette: string; hex: string | null }>;
  ribbons: Record<string, OfficialRibbon>;
  /** Each branch's order of precedence, written as in its collection */
  precedence?: Record<string, { source: string; order: (string | string[])[]; rightBreast?: string[] }>;
}

export interface OfficialRibbon {
  status: 'official' | 'secondary' | 'unsourced';
  source?: string;
  reason?: string;
  orientation?: 'horizontal';
  angle?: number;
  /** One run of slanted or repeating stripes */
  repeat?: string;
  /** This ribbon's width, if it is not the usual one */
  width?: string;
  frame?: 'gold' | 'silver';
  /** Devices that are part of the award, as in a rack */
  devices?: string;
  stars?: { count: number; diameter: string; yarn: string };
  /** [width, color number], in the order of the collection's stripes */
  stripes?: [width: string, yarn: string][];
}

/** Half of the smallest step that sources use, 1/64 inch or 0.1 mm, would hide a wrong stripe. This is far below it. */
const TOLERANCE = 1e-6;

/** Every way in which a collection differs from the official designs, one line each */
export function checkDesigns(file: Collection, official: OfficialDesigns): string[] {
  const { dimensions, yarns, ribbons } = official;
  const collection = loadCollection(file);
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

  const width = length(dimensions.ribbonWidth, 'ribbonWidth');
  const height = length(dimensions.ribbonHeight, 'ribbonHeight');
  const weave = dimensions.horizontalWeaveWidth ? length(dimensions.horizontalWeaveWidth, 'horizontalWeaveWidth') : height;
  if (differs(collection.size.width, width)) problems.push(`Ribbons are ${collection.size.width} in wide, not ${width} in.`);
  if (differs(collection.size.height, height)) problems.push(`Ribbons are ${collection.size.height} in high, not ${height} in.`);

  for (const [number, yarn] of Object.entries(yarns)) {
    const hex = colorOf(yarn.palette);
    if (!hex) problems.push(`Color ${number}: there is no color "${yarn.palette}".`);
    else if (yarn.hex && hex !== yarn.hex) problems.push(`Color ${number}: "${yarn.palette}" is ${hex}, not ${yarn.hex}.`);
  }

  const orders = official.precedence ?? {};
  for (const code of new Set([...collection.branches.keys(), ...Object.keys(orders)])) {
    const drawn = file.branches?.[code]?.precedence;
    const record = orders[code];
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

  const own = new Map(collection.ribbons.filter(r => !r.aliasOf).map(r => [r.id, r]));
  const recorded = new Set(Object.keys(ribbons));
  for (const id of own.keys()) if (!recorded.has(id)) problems.push(`${id}: there is no official record.`);

  // A second code needs a record of its own only when its devices differ from the first one's
  const devicesOf = new Map(file.ribbons.map(r => [r.id, r.devices]));
  const checkDevices = (id: string, record: OfficialRibbon) => {
    const devices = devicesOf.get(id) ?? '';
    if (devices !== (record.devices ?? '')) problems.push(`${id}: the devices are "${devices}", not "${record.devices ?? ''}".`);
  };
  const aliases = new Set(collection.ribbons.filter(r => r.aliasOf && devicesOf.get(r.id) !== undefined).map(r => r.id));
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
