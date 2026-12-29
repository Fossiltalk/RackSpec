import type {
  RackSpec,
  Row,
  RibbonToken,
  DeviceToken,
  DeviceStyle,
  RegistryEntry,
  RibbonArtwork,
} from './types.js';
import { type Registry, resolveSlug } from './registry.js';
import type { DeviceStack } from './types.js';
import { fillRows, lapelRows } from './arrange.js';
import { applyDisplayMode } from './display.js';
import { suggestRibbon } from './suggest.js';
import { type LoadedDevice, US_SIZE } from './collections.js';
import { type DeviceCode, DEVICE_CODES } from './device-codes.js';
import { warn } from './warnings.js';

// ─── Physical constants (at 96 dpi) ───────────────────────────────────────────

export const RIBBON_W = 132;  // 1-3/8 in
export const RIBBON_H = 36;   // 3/8 in
export const FRAME_W  = 138;  // unit-award emblem: 1-7/16 in
export const FRAME_H  = 54;   // unit-award emblem: 9/16 in
export const FRAME_BAND = 6;  // width of the frame on each side: 1/16 in
export const RIBBON_GAP = 2;  // px between ribbons in a row

const ROW_SPACING: Record<0 | 1 | 2, number> = { 0: 0, 1: 12, 2: 24 };

// Star diameters (px at 96 dpi)
export const STAR_PERSONAL_D = 30;   // 5/16 in
export const STAR_CAMPAIGN_D = 18;   // 3/16 in
export const OLC_SIZE = 30;          // oak leaf cluster across: 5/16 in
export const HOURGLASS_W = 20;
export const HOURGLASS_H = 30;       // 5/16 in
export const CLASP_W = 116;          // Good Conduct clasp as worn; the official 1-3/8 in would span the ribbon
export const CLASP_H = 12;           // 1/8 in
export const DISK_D = 20;            // numbered disk, estimated from a photograph

// ─── Layout types ─────────────────────────────────────────────────────────────

export interface LayoutDevice {
  typeCode: string;
  material?: string;
  count?: number;
  param?: string;
  /** Center x within the ribbon (ribbon-local coordinates) */
  cx: number;
  /** Center y within the ribbon (ribbon-local coordinates) */
  cy: number;
  /** Set for a device that a collection adds */
  shape?: LoadedDevice;
  /** Size multiplier, below 1 when a crowded ribbon needs smaller devices (default 1) */
  size?: number;
}

export interface LayoutRibbon {
  /** Top-left x in SVG coordinates */
  x: number;
  /** Top-left y in SVG coordinates */
  y: number;
  width: number;
  height: number;
  artwork: RibbonArtwork;
  frame?: 'gold' | 'silver';
  devices: LayoutDevice[];
  /** Scale that the devices are drawn at */
  deviceScale: number;
  /** Accessible name from registry */
  name?: string;
}

export interface LayoutBlock {
  ribbons: LayoutRibbon[];
  totalWidth: number;
  totalHeight: number;
}

export interface RackLayout {
  left: LayoutBlock;
  right?: LayoutBlock;
  totalWidth: number;
  totalHeight: number;
}

// ─── Main layout resolver ─────────────────────────────────────────────────────

export function resolveLayout(
  rack: RackSpec,
  registry: Registry,
  scale: number = 96,
): RackLayout {
  const scaleFactor = scale / 96;

  const branches = new Set([...registry.branches.keys(), ...[...registry.entries.values()].flatMap(entry => entry.branch)]);
  if (!branches.has(rack.header.br)) {
    warn('UNKNOWN_BRANCH', `Unknown branch "br:${rack.header.br}", so devices are arranged in one row. Known: ${[...branches].join(', ')}.`);
  }

  if (rack.header.wd === 'even' && registry.branches.has(rack.header.br) && !registry.branches.get(rack.header.br)!.size.evenWidth) {
    warn('INVALID_FIELD_VALUE', `"br:${rack.header.br}" has no one width for all ribbons, so "wd:even" does nothing.`);
  }

  const left = layoutBlock(applyDisplayMode(rack), rack.header, registry, 0, 0, scaleFactor, true);
  let right: LayoutBlock | undefined;

  if (rack.rightRows) {
    const rightX = left.totalWidth + Math.round(20 * scaleFactor);
    right = layoutBlock(rack.rightRows, rack.header, registry, rightX, 0, scaleFactor);
  }

  const totalWidth = right
    ? left.totalWidth + Math.round(20 * scaleFactor) + right.totalWidth
    : left.totalWidth;
  const totalHeight = Math.max(left.totalHeight, right?.totalHeight ?? 0);

  return { left, right, totalWidth, totalHeight };
}

/**
 * Enforce the row width. If any row is too long the whole block is re-wrapped in
 * order, with the short row where the branch wears it.
 */
export function wrapRows(rows: Row[], maxPerRow: number, shortRow?: 'top' | 'bottom', upper?: number[]): Row[] {
  if (rows.every(row => row.length <= maxPerRow)) return rows;
  warn('ROW_TOO_LONG', `A row has more than ${maxPerRow} ribbons (rw:${maxPerRow}) — re-wrapping the rack.`);
  return fillRows(rows.flat(), maxPerRow, shortRow, upper);
}

interface EdgeRow {
  width: number;
  count: number;
  isFull: boolean;
  /** Where the rack puts it if it is short. Without one, it is centered. */
  side?: 'left' | 'right';
  lift: number;
}

/**
 * Lines the full rows up on one side, each shifted from the one below it, so that this side of the rack is a
 * straight line however wide the ribbons are. Short rows follow the row next to them (SPEC.md §9.3).
 */
function alongEdge(rows: EdgeRow[], edge: 'left' | 'right', leastWidth: number): { starts: number[]; totalWidth: number } {
  const most = Math.max(...rows.map(row => row.count));
  const isOnEdge = (row: EdgeRow) => row.isFull || row.side === edge;
  // A rack with only short rows has its longest ones in place of full rows
  const lined = rows.some(isOnEdge) ? rows.map(isOnEdge) : rows.map(row => row.count === most);
  const starts = rows.map(row => (edge === 'right' ? -row.width : 0) + row.lift);

  const follow = (i: number, next: number) => {
    const [row, other] = [rows[i]!, rows[next]!];
    const spare = other.width - row.width;
    if (row.side) starts[i] = starts[next]! + (row.side === 'right' ? spare : 0) + row.lift - other.lift;
    else starts[i] = starts[next]! + spare / 2;
  };
  const first = lined.indexOf(true);
  for (let i = first - 1; i >= 0; i--) follow(i, i + 1);
  for (let i = first + 1; i < rows.length; i++) if (!lined[i]) follow(i, i - 1);

  const left = Math.min(...starts);
  const used = Math.max(...rows.map((row, i) => starts[i]! + row.width)) - left;
  const totalWidth = Math.ceil(Math.max(used, leastWidth));
  return { starts: starts.map(x => Math.round(x - left + (totalWidth - used) / 2)), totalWidth };
}

function layoutBlock(
  inputRows: Row[],
  header: RackSpec['header'],
  registry: Registry,
  offsetX: number,
  offsetY: number,
  scaleFactor: number,
  isMain = false,
): LayoutBlock {
  const ribbons: LayoutRibbon[] = [];
  const branch = registry.branches.get(header.br);
  const ownSize = branch?.size ?? US_SIZE;
  const even = header.wd === 'even' ? ownSize.evenWidth : undefined;
  const size = even === undefined ? ownSize : { ...ownSize, width: even };
  const px = (inches: number, extra = 0) => Math.round((inches * 96 + extra) * scaleFactor);
  const rh = px(size.height);
  const frameH = px(size.height, FRAME_H - RIBBON_H);
  const gap = px(size.gap);
  const rowSpacingPx = Math.round(ROW_SPACING[header.sp] * scaleFactor);
  const maxPerRow = header.rw;
  // Devices shrink on ribbons that are lower than the US ones they are sized for
  const deviceScale = scaleFactor * Math.min(1, (size.height * 96) / RIBBON_H);

  const upper = isMain ? lapelRows(header, branch) : [];
  const rows = wrapRows(inputRows, maxPerRow, branch?.shortRow, upper).map(row =>
    row.map(token => {
      const visuals = resolveRibbonVisuals(token, registry, header.br);
      const { entry } = visuals;
      const own = even === undefined && entry?.width !== undefined && (entry.collection === undefined || entry.collection === branch?.collection);
      const inches = own ? entry!.width! : size.width;
      return { token, visuals, own, width: px(inches, visuals.frame ? FRAME_W - RIBBON_W : 0) };
    }),
  );

  // One framed ribbon widens every column, so that columns stay aligned. Ribbons of different
  // widths have no columns, and sit side by side.
  const all = rows.flat();
  const cellW = px(size.width, all.some(r => r.visuals.frame) ? FRAME_W - RIBBON_W : 0);
  const columns = !all.some(r => r.own);
  const cell = (r: { width: number }) => (columns ? cellW : r.width);
  const rowWidth = (row: { width: number }[]) => row.reduce((sum, r) => sum + cell(r), 0) + (row.length - 1) * gap;
  const fullRowWidth = Math.max(maxPerRow * cellW + (maxPerRow - 1) * gap, ...rows.map(rowWidth));

  // Each row is a step to the side of the one below it. The whole block stays right of offsetX.
  const step = (branch?.rowShift ?? 0) * 96 * scaleFactor * (isMain ? 1 : 0);
  const lift = (rowIdx: number) => Math.round(step >= 0 ? step * (rows.length - 1 - rowIdx) : -step * rowIdx);
  const isUpper = (rowIdx: number) => header.ra === 'tr' && rowIdx < Math.max(1, upper.length);
  const edge = isMain ? branch?.edge : undefined;
  const placed = edge && alongEdge(
    rows.map((row, i) => ({
      width: rowWidth(row),
      isFull: row.length >= maxPerRow,
      count: row.length,
      side: isUpper(i) ? 'right' : header.ra === 'l' ? 'left' : header.ra === 'r' ? 'right' : undefined,
      lift: lift(i),
    })), edge, fullRowWidth);
  const totalWidth = placed?.totalWidth ?? fullRowWidth + Math.max(lift(0), lift(rows.length - 1));

  let currentY = offsetY;

  // Rows are ordered top-to-bottom (row[0] = topmost displayed)
  rows.forEach((row, rowIdx) => {
    const spare = fullRowWidth - rowWidth(row);
    let x = offsetX + lift(rowIdx);
    if (placed) x = offsetX + placed.starts[rowIdx]!;
    else if (header.ra === 'r' || isUpper(rowIdx)) x += spare;
    else if (header.ra !== 'l') x += Math.round(spare / 2);

    const rowH = row.some(r => r.visuals.frame) ? frameH : rh;

    row.forEach(ribbon => {
      const { token, width } = ribbon;
      const { entry, ...visuals } = ribbon.visuals;
      const height = visuals.frame ? frameH : rh;
      ribbons.push({
        x: x + Math.floor((cell(ribbon) - width) / 2),
        y: currentY + (rowH - height) / 2,
        width,
        height,
        ...visuals,
        deviceScale,
        devices: computeDevicePositions([...(entry?.devices ?? []), ...token.decorations], width, height, deviceScale, branch?.deviceStyle, registry.devices),
      });
      x += cell(ribbon) + gap;
    });

    currentY += rowH + (rowIdx < rows.length - 1 ? rowSpacingPx : 0);
  });

  return { ribbons, totalWidth, totalHeight: currentY - offsetY };
}

// ─── Visual resolution ────────────────────────────────────────────────────────

interface RibbonVisuals {
  /** Set for a ribbon from the registry */
  entry?: RegistryEntry;
  artwork: RibbonArtwork;
  frame?: 'gold' | 'silver';
  name?: string;
}

function resolveRibbonVisuals(
  token: RibbonToken,
  registry: Registry,
  branch: string,
): RibbonVisuals {
  let artwork: RibbonArtwork;
  let registryFrame: 'gold' | 'silver' | 'none' | undefined;
  let name: string | undefined;
  let entry: RegistryEntry | undefined;

  if (token.ref.kind === 'slug') {
    entry = resolveSlug(registry, token.ref.id) ?? undefined;
    if (!entry) {
      const suggestion = suggestRibbon(token.ref.id, registry.entries.values(), branch);
      warn('UNKNOWN_RIBBON', `Unknown ribbon "${token.ref.id}", drawn as a gray bar.${suggestion ? ` Did you mean "${suggestion}"?` : ''}`);
      name = `Unknown ribbon: ${token.ref.id}`;
      artwork = { stripes: [{ color: '#CCCCCC', width: 1 }] };
    } else {
      artwork = entry;
      registryFrame = entry.frame as 'gold' | 'silver' | 'none' | undefined;
      name = entry.name;
      warnUnauthorizedDevices(token, entry, registry);
    }
  } else {
    artwork = { stripes: token.ref.stripes };
  }

  // Override frame from decoration flags (@f:gold, @f:silver, @f:none)
  // Track whether ANY @f flag was explicitly set so @f:none can suppress the registry default.
  let explicitFrame: 'gold' | 'silver' | 'none' | null = null;
  for (const d of token.decorations) {
    if (d.kind === 'flag' && d.key === 'f') {
      explicitFrame = d.value;
    }
  }

  warnDeviceDetails(token, registry);

  let frame: 'gold' | 'silver' | undefined;
  if (explicitFrame !== null) {
    // @f:none → no frame (SPEC.md §5.1)
    frame = explicitFrame === 'none' ? undefined : explicitFrame;
  } else if (registryFrame && registryFrame !== 'none') {
    frame = registryFrame;
  }

  return { artwork, frame, name, entry };
}

/** A count or text that the device cannot show, or one it needs and lacks */
function warnDeviceDetails(token: RibbonToken, registry: Registry): void {
  for (const d of token.decorations) {
    if (d.kind !== 'device') continue;
    const added = registry.devices.get(d.typeCode);
    const known: DeviceCode | undefined = added ? { count: added.count || undefined } : DEVICE_CODES.get(d.typeCode);
    if (!known) continue;
    if (added && d.material && !added.materials.includes(d.material)) {
      warn('DEVICE_DETAIL', `Device "${d.typeCode}" does not come in the material "${d.material}", so "${added.materials[0]}" is used.`);
    }
    if (d.count !== undefined && !known.count) {
      warn('DEVICE_DETAIL', `Device "${d.typeCode}" has no count, so ${d.count} was ignored.`);
    }
    if (d.param !== undefined && !known.text) {
      warn('DEVICE_DETAIL', `Device "${d.typeCode}" has no text, so "${d.param}" was ignored.`);
    }
    if (known.needsDetail && !(known.text && d.param) && !(known.count && d.count)) {
      warn('DEVICE_DETAIL', `Device "${d.typeCode}" needs text, such as ${d.typeCode}:3.`);
    }
  }
}

function warnUnauthorizedDevices(token: RibbonToken, entry: RegistryEntry, registry: Registry): void {
  const { authorizedDevices } = entry;
  if (!authorizedDevices) return;
  const types = token.decorations.flatMap(d => (d.kind === 'device' ? [d.typeCode] : []));
  for (const type of new Set(types)) {
    if ((DEVICE_CODES.has(type) || registry.devices.has(type)) && !authorizedDevices.includes(type)) {
      const allowed = authorizedDevices.length > 0 ? authorizedDevices.join(', ') : 'none';
      warn('UNLISTED_DEVICE', `Device "${type}" is not listed for ${entry.id} (listed: ${allowed}).`);
    }
  }
}

// ─── Device position computation (SPEC.md §5.3) ────────────────────────────────────
//
// Positions below are as the viewer sees the rack: the wearer's right is the
// viewer's left.
//
// 'row' (default), the US Army's style: every device sits in one centered row, in the order given
// by DA PAM 670-1, 22-11 — arrowhead, hourglass, letter, silver, bronze, numeral.
//
// 'centered', the US naval style: one device is centered and the
// others alternate around it, starting at the wearer's right. A letter takes the
// center, then a silver star. Numerals go to the wearer's far left. (Navy Uniform
// Regulations, articles 5316, 5317 and 5319.)

/** Devices where a count means "draw this many". */
const REPEATED_TYPES = new Set(['st', 'stc', 'olc', 'hg', 'ros']);
/** Types where a count is drawn as part of one device */
const COUNTED_TYPES = new Set(['knt', 'mbr']);
const MAX_REPEAT = 10;
const MAX_DEVICES = 20; // on one ribbon

const LETTER_ORDER = ['vd', 'cd', 'rd', 'od', 'md'];

const DEVICE_GAP = 3;     // px between neighboring devices
const DEVICE_MARGIN = 3;  // px kept clear at each end of the ribbon

export function computeDevicePositions(
  decorations: RibbonToken['decorations'],
  ribbonW: number,
  ribbonH: number,
  scaleFactor: number = 1,
  style: DeviceStyle = 'row',
  added: Map<string, LoadedDevice> = new Map(),
): LayoutDevice[] {
  let devices: PinnedDevice[] = decorations
    .filter((d): d is DeviceToken => d.kind === 'device')
    .map(d => (added.has(d.typeCode) ? { ...d, shape: added.get(d.typeCode) } : d))
    .flatMap(expandCount);
  if (devices.length > MAX_DEVICES) {
    warn('TOO_MANY_DEVICES', `A ribbon has ${devices.length} devices — drawing ${MAX_DEVICES}.`);
    devices = devices.slice(0, MAX_DEVICES);
  }
  const cx = ribbonW / 2;
  const own = (d: PinnedDevice): Box => ({ w: deviceWidth(d, ribbonW, ribbonH, scaleFactor), h: deviceHeight(d, ribbonH, scaleFactor) });
  const room = ribbonH;
  devices = stackDevices(devices);
  const width = (d: PinnedDevice) => (d.stacked ? columnBox(d, own, scaleFactor, room).w : own(d).w);
  const space: DeviceSpace = {
    min: DEVICE_MARGIN * scaleFactor,
    max: ribbonW - DEVICE_MARGIN * scaleFactor,
    gap: DEVICE_GAP * scaleFactor,
    cy: ribbonH / 2,
    width,
  };

  const auto = devices.filter(d => !d.pos);
  const placed = style === 'centered'
    ? placeAroundCenter(auto, cx, space)
    : placeInRow(auto, cx, space);

  // Explicit @pos overrides: each position holds its own small row
  const groups = [['l', cx - ribbonW / 4], ['c', cx], ['r', cx + ribbonW / 4]] as const;
  for (const [pos, anchor] of groups) {
    placed.push(...placeInRow(devices.filter(d => d.pos === pos), anchor, space));
  }
  if (!placed.some(d => (d as PinnedDevice & LayoutDevice).stacked)) return placed;

  // What lies behind or in front of a device with a count is centered on all of its copies
  const layers = placed.map(d => {
    const { copyOf } = d as LayoutDevice & PinnedDevice;
    const copies = copyOf ? placed.filter(p => (p as LayoutDevice & PinnedDevice).copyOf === copyOf).map(p => p.cx) : [d.cx];
    return unstack(d, (Math.min(...copies) + Math.max(...copies)) / 2, own, scaleFactor, room);
  });
  return [...layers.flatMap(l => l.behind), ...layers.flatMap(l => l.level), ...layers.flatMap(l => l.front)];
}

/**
 * `stacked` has the devices that share this one's place, from the nearest to the farthest. `copyOf` is the same for
 * all devices that one count draws.
 */
type PinnedDevice = DeviceToken & { shape?: LoadedDevice; stacked?: PinnedDevice[]; copyOf?: DeviceToken };

// ─── Stacks (SPEC.md §9.2) ────────────────────────────────────────────────────

interface Box { w: number; h: number }

const STACK_GAP = 1;    // px between the devices of a column

/**
 * Gives each device that is worn above, below, behind or in front of another to the one before it in the rack, or
 * to the next one if there is none. Without any other device, the first of them carries the rest.
 */
function stackDevices(devices: PinnedDevice[]): PinnedDevice[] {
  if (!devices.some(d => d.shape?.stack)) return devices;
  const carriers = new Map(devices.map(d => [d, [] as PinnedDevice[]]));
  const inPlace = (d: PinnedDevice) => (other: PinnedDevice) => d.pos === undefined || other.pos === d.pos;
  const loose: PinnedDevice[] = [];
  devices.forEach((d, i) => {
    if (!d.shape?.stack) return;
    const isBase = (other: PinnedDevice) => !other.shape?.stack && inPlace(d)(other);
    const base = devices.slice(0, i).reverse().find(isBase) ?? devices.slice(i + 1).find(isBase) ?? loose.find(inPlace(d));
    if (!base) {
      loose.push(d);
      return;
    }
    carriers.get(base)!.push(d);
    carriers.delete(d);
  });
  return [...carriers].map(([d, stacked]) => (stacked.length > 0 ? { ...d, stacked } : d));
}

const inColumn = (d: PinnedDevice) => d.shape?.stack === 'above' || d.shape?.stack === 'below';

/** Size of a device with those that share its place. `fit` is below 1 if they must shrink to the ribbon's height. */
function columnBox(d: PinnedDevice, own: (d: PinnedDevice) => Box, scaleFactor: number, room: number): Box & { core: number; fit: number } {
  const all = [d, ...d.stacked!];
  const column = d.stacked!.filter(inColumn);
  const core = Math.max(...all.filter(x => !column.includes(x)).map(x => own(x).h));
  const h = core + column.reduce((sum, x) => sum + own(x).h + STACK_GAP * scaleFactor, 0);
  // Devices that only lie on one another are as large as each is alone
  const fit = column.length > 0 ? Math.min(1, room / h) : 1;
  // Something that lies on several copies must not push them apart
  const wide = d.copyOf ? [d, ...column] : all;
  return { w: Math.max(...wide.map(x => own(x).w)) * fit, h: h * fit, core, fit };
}

/** The devices that share a place. Those behind and in front are centered on `middle`. */
function unstack(d: LayoutDevice & { stacked?: PinnedDevice[] }, middle: number, own: (d: PinnedDevice) => Box, scaleFactor: number, room: number): Record<'behind' | 'level' | 'front', LayoutDevice[]> {
  const { stacked, ...base } = d;
  if (!stacked) return { behind: [], level: [d], front: [] };
  const { h, core, fit } = columnBox(d as unknown as PinnedDevice, own, scaleFactor, room);
  const size = (d.size ?? 1) * fit;
  const gap = STACK_GAP * scaleFactor * size;
  const of = (stack: DeviceStack) => stacked.filter(x => x.shape!.stack === stack);

  const above = of('above').reduce((sum, x) => sum + own(x).h * size + gap, 0);
  const cy = d.cy - (h * (d.size ?? 1)) / 2 + above + (core * size) / 2;
  const at = (x: PinnedDevice, y: number, cx = d.cx): LayoutDevice => ({ ...x, cx, cy: y, size });
  const column = (devices: PinnedDevice[], direction: 1 | -1) => {
    let edge = cy + (direction * core * size) / 2;
    return devices.map(x => {
      const height = own(x).h * size;
      const y = edge + direction * (gap + height / 2);
      edge += direction * (gap + height);
      return at(x, y);
    });
  };
  return {
    behind: of('behind').map(x => at(x, cy, middle)),
    level: [{ ...base, cy, size }, ...column(of('above'), -1), ...column(of('below'), 1)],
    front: of('front').map(x => at(x, cy, middle)),
  };
}

interface DeviceSpace {
  min: number;
  max: number;
  gap: number;
  cy: number;
  width: (d: PinnedDevice) => number;
}

function expandCount(d: PinnedDevice): PinnedDevice[] {
  if (!d.shape?.count && !REPEATED_TYPES.has(d.typeCode) && !COUNTED_TYPES.has(d.typeCode)) return [d];
  let n = d.count ?? 1;
  if (n > MAX_REPEAT) {
    warn('TOO_MANY_DEVICES', `Device count ${n} is too large — drawing ${MAX_REPEAT}.`);
    n = MAX_REPEAT;
  }
  // Good Conduct loops share one bar, and medal bars are drawn as one stack
  if (COUNTED_TYPES.has(d.typeCode)) return [{ ...d, count: n }];
  return Array.from({ length: n }, () => ({ ...d, count: 1, ...(n > 1 && { copyOf: d }) }));
}

function deviceWidth(d: PinnedDevice, ribbonW: number, ribbonH: number, scaleFactor: number): number {
  if (d.shape) return d.shape.width * 96 * scaleFactor;
  switch (d.typeCode) {
    case 'st':   return STAR_PERSONAL_D * scaleFactor;
    case 'stc':  return STAR_CAMPAIGN_D * scaleFactor;
    case 'olc':  return OLC_SIZE * scaleFactor;
    case 'mid':  return OLC_SIZE * 0.8 * scaleFactor;
    case 'knt':  return CLASP_W * scaleFactor;
    case 'hg':   return HOURGLASS_W * scaleFactor;
    case 'arr':  return 12 * scaleFactor;
    case 'ros':  return 20 * scaleFactor;
    case 'md':   return ribbonH * 0.65 * 0.95;
    case 'vd':
    case 'cd':
    case 'rd':
    case 'od':   return ribbonH * 0.65 * 0.78;
    case 'num':  return ribbonH * 0.7 * 0.6 * (d.param ?? String(d.count ?? '?')).length;
    case 'dsk':  return DISK_D * scaleFactor;
    case 'clsp': return ribbonW * 0.75;
    case 'mbr':  return ribbonW * 0.4;
    default:     return 0; // unknown devices are skipped by the renderer
  }
}

/** Height as drawn, or of the line for a letter or a number */
function deviceHeight(d: PinnedDevice, ribbonH: number, scaleFactor: number): number {
  if (d.shape) return d.shape.height * 96 * scaleFactor;
  switch (d.typeCode) {
    case 'st':   return STAR_PERSONAL_D * scaleFactor;
    case 'stc':  return STAR_CAMPAIGN_D * scaleFactor;
    case 'olc':  return OLC_SIZE * scaleFactor;
    case 'mid':  return OLC_SIZE * 0.8 * scaleFactor;
    case 'knt':  return CLASP_H * scaleFactor;
    case 'hg':   return HOURGLASS_H * scaleFactor;
    case 'arr':  return 14 * scaleFactor;
    case 'ros':  return 20 * scaleFactor;
    case 'dsk':  return DISK_D * scaleFactor;
    case 'num':  return ribbonH * 0.7 * 0.72;
    case 'clsp': return ribbonH * 0.6;
    case 'mbr':  return ribbonH * 0.8;
    default:     return ribbonH * 0.65 * 0.72;
  }
}

function isSilverAward(d: PinnedDevice): boolean {
  return d.material === 's' && ['olc', 'st', 'stc'].includes(d.typeCode);
}

/** Sort key, from the viewer's left to right. */
function deviceRank(d: PinnedDevice): number {
  if (d.typeCode === 'arr') return 0;
  if (d.typeCode === 'hg') return 1;
  if (LETTER_ORDER.includes(d.typeCode)) return 2 + LETTER_ORDER.indexOf(d.typeCode) / 10;
  if (isSilverAward(d)) return 3;
  if (d.typeCode === 'num' || d.typeCode === 'dsk') return 5;
  return 4;
}

/** Place devices side by side, centered on `anchor`, shrinking them if they do not fit. */
function placeInRow(devices: PinnedDevice[], anchor: number, space: DeviceSpace): LayoutDevice[] {
  if (devices.length === 0) return [];
  const sorted = [...devices].sort((a, b) => deviceRank(a) - deviceRank(b));
  const natural = sorted.reduce((sum, d) => sum + space.width(d), 0) + (sorted.length - 1) * space.gap;
  const size = Math.min(1, (space.max - space.min) / natural);
  const total = natural * size;

  // Keep the row on the ribbon when it is anchored off-center
  let x = Math.min(Math.max(anchor - total / 2, space.min), space.max - total);
  return sorted.map(d => {
    const w = space.width(d) * size;
    const cx = x + w / 2;
    x += w + space.gap * size;
    return { ...d, cx, cy: space.cy, size };
  });
}

/** Center the senior device and alternate the rest around it, wearer's right first. */
function placeAroundCenter(devices: PinnedDevice[], cx: number, space: DeviceSpace): LayoutDevice[] {
  const numerals = devices.filter(d => d.typeCode === 'num');
  const others = devices.filter(d => d.typeCode !== 'num');
  const letters = others
    .filter(d => LETTER_ORDER.includes(d.typeCode))
    .sort((a, b) => deviceRank(a) - deviceRank(b));
  const silver = others.filter(isSilverAward);
  const rest = others.filter(d => !letters.includes(d) && !silver.includes(d));

  // A numeral on its own is centered, like any single device
  if (others.length === 0) return placeInRow(numerals, cx, space);

  // Letters stay together in the center; without them a silver star takes it
  let center = letters;
  let around = [...silver, ...rest];
  if (center.length === 0 && silver.length > 0) {
    center = [silver[0]];
    around = [...silver.slice(1), ...rest];
  }

  const left: PinnedDevice[] = [];
  const right: PinnedDevice[] = [];
  if (center.length === 0 && around.length % 2 === 1) center = [around.shift()!];
  around.forEach((d, i) => (i % 2 === 0 ? left.unshift(d) : right.push(d)));

  const span = (row: PinnedDevice[]) =>
    row.reduce((sum, d) => sum + space.width(d), 0) + Math.max(0, row.length - 1) * space.gap;
  const centerSpan = span(center);
  const reach = (row: PinnedDevice[]) =>
    centerSpan / 2 + (row.length ? span(row) + (center.length ? space.gap : space.gap / 2) : 0);
  const numeralSpan = numerals.length ? span(numerals) + space.gap : 0;

  // Everything shares one size, limited by whichever side is fuller
  const half = (space.max - space.min) / 2;
  const size = Math.min(1, half / reach(left), half / (reach(right) + numeralSpan));

  const out: LayoutDevice[] = [];
  const lay = (row: PinnedDevice[], start: number) => {
    let x = start;
    for (const d of row) {
      const w = space.width(d) * size;
      out.push({ ...d, cx: x + w / 2, cy: space.cy, size });
      x += w + space.gap * size;
    }
  };
  lay(left, cx - reach(left) * size);
  lay(center, cx - (centerSpan / 2) * size);
  lay(right, cx + (reach(right) - span(right)) * size);
  lay(numerals, space.max - span(numerals) * size);
  return out;
}
