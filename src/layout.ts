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
import { applyDisplayMode } from './display.js';
import { suggestRibbon } from './suggest.js';
import { DEVICE_CODES } from './device-codes.js';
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

  const left = layoutBlock(applyDisplayMode(rack), rack.header, registry, 0, 0, scaleFactor);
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
 * order, keeping full rows at the bottom and the short row on top.
 */
export function wrapRows(rows: Row[], maxPerRow: number): Row[] {
  if (rows.every(row => row.length <= maxPerRow)) return rows;
  warn('ROW_TOO_LONG', `A row has more than ${maxPerRow} ribbons (rw:${maxPerRow}) — re-wrapping the rack.`);
  const tokens = rows.flat();
  const wrapped: Row[] = [];
  const topCount = tokens.length % maxPerRow;
  if (topCount > 0) wrapped.push(tokens.slice(0, topCount));
  for (let i = topCount; i < tokens.length; i += maxPerRow) {
    wrapped.push(tokens.slice(i, i + maxPerRow));
  }
  return wrapped;
}

function layoutBlock(
  inputRows: Row[],
  header: RackSpec['header'],
  registry: Registry,
  offsetX: number,
  offsetY: number,
  scaleFactor: number,
): LayoutBlock {
  const ribbons: LayoutRibbon[] = [];
  const rw = Math.round(RIBBON_W * scaleFactor);
  const rh = Math.round(RIBBON_H * scaleFactor);
  const frameW = Math.round(FRAME_W * scaleFactor);
  const frameH = Math.round(FRAME_H * scaleFactor);
  const gap = Math.round(RIBBON_GAP * scaleFactor);
  const rowSpacingPx = Math.round(ROW_SPACING[header.sp] * scaleFactor);
  const maxPerRow = header.rw;
  const deviceStyle = registry.branches.get(header.br)?.deviceStyle;

  const rows = wrapRows(inputRows, maxPerRow).map(row =>
    row.map(token => ({ token, visuals: resolveRibbonVisuals(token, registry, header.br) })),
  );

  // One framed ribbon widens every column, so that columns stay aligned.
  const cellW = rows.some(row => row.some(r => r.visuals.frame)) ? frameW : rw;
  const rowWidth = (count: number) => count * cellW + (count - 1) * gap;
  const fullRowWidth = rowWidth(maxPerRow);

  let currentY = offsetY;

  // Rows are ordered top-to-bottom (row[0] = topmost displayed)
  rows.forEach((row, rowIdx) => {
    let rowOffsetX = offsetX;
    if (row.length < maxPerRow) {
      const spare = fullRowWidth - rowWidth(row.length);
      if (header.ra === 'c') rowOffsetX += Math.round(spare / 2);
      else if (header.ra === 'r') rowOffsetX += spare;
    }

    const rowH = row.some(r => r.visuals.frame) ? frameH : rh;

    row.forEach(({ token, visuals }, colIdx) => {
      const width = visuals.frame ? frameW : rw;
      const height = visuals.frame ? frameH : rh;
      ribbons.push({
        x: rowOffsetX + colIdx * (cellW + gap) + Math.floor((cellW - width) / 2),
        y: currentY + (rowH - height) / 2,
        width,
        height,
        ...visuals,
        devices: computeDevicePositions(token.decorations, width, height, scaleFactor, deviceStyle),
      });
    });

    currentY += rowH + (rowIdx < rows.length - 1 ? rowSpacingPx : 0);
  });

  return { ribbons, totalWidth: fullRowWidth, totalHeight: currentY - offsetY };
}

// ─── Visual resolution ────────────────────────────────────────────────────────

interface RibbonVisuals {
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

  if (token.ref.kind === 'slug') {
    const entry = resolveSlug(registry, token.ref.id);
    if (!entry) {
      const suggestion = suggestRibbon(token.ref.id, registry.entries.values(), branch);
      warn('UNKNOWN_RIBBON', `Unknown ribbon "${token.ref.id}", drawn as a gray bar.${suggestion ? ` Did you mean "${suggestion}"?` : ''}`);
      name = `Unknown ribbon: ${token.ref.id}`;
      artwork = { stripes: [{ color: '#CCCCCC', width: 1 }] };
    } else {
      artwork = entry;
      registryFrame = entry.frame as 'gold' | 'silver' | 'none' | undefined;
      name = entry.name;
      warnUnauthorizedDevices(token, entry);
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

  warnDeviceDetails(token);

  let frame: 'gold' | 'silver' | undefined;
  if (explicitFrame !== null) {
    // @f:none → no frame (SPEC.md §5.1)
    frame = explicitFrame === 'none' ? undefined : explicitFrame;
  } else if (registryFrame && registryFrame !== 'none') {
    frame = registryFrame;
  }

  return { artwork, frame, name };
}

/** A count or text that the device cannot show, or one it needs and lacks */
function warnDeviceDetails(token: RibbonToken): void {
  for (const d of token.decorations) {
    const known = d.kind === 'device' ? DEVICE_CODES.get(d.typeCode) : undefined;
    if (d.kind !== 'device' || !known) continue;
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

function warnUnauthorizedDevices(token: RibbonToken, entry: RegistryEntry): void {
  const { authorizedDevices } = entry;
  if (!authorizedDevices) return;
  const types = token.decorations.flatMap(d => (d.kind === 'device' ? [d.typeCode] : []));
  for (const type of new Set(types)) {
    if (DEVICE_CODES.has(type) && !authorizedDevices.includes(type)) {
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
const REPEATED_TYPES = new Set(['st', 'stc', 'olc', 'hg']);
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
): LayoutDevice[] {
  let devices = decorations
    .filter((d): d is DeviceToken => d.kind === 'device')
    .flatMap(expandCount);
  if (devices.length > MAX_DEVICES) {
    warn('TOO_MANY_DEVICES', `A ribbon has ${devices.length} devices — drawing ${MAX_DEVICES}.`);
    devices = devices.slice(0, MAX_DEVICES);
  }
  const cx = ribbonW / 2;
  const width = (d: DeviceToken) => deviceWidth(d, ribbonW, ribbonH, scaleFactor);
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
  return placed;
}

interface DeviceSpace {
  min: number;
  max: number;
  gap: number;
  cy: number;
  width: (d: DeviceToken) => number;
}

function expandCount(d: DeviceToken): DeviceToken[] {
  if (!REPEATED_TYPES.has(d.typeCode) && !COUNTED_TYPES.has(d.typeCode)) return [d];
  let n = d.count ?? 1;
  if (n > MAX_REPEAT) {
    warn('TOO_MANY_DEVICES', `Device count ${n} is too large — drawing ${MAX_REPEAT}.`);
    n = MAX_REPEAT;
  }
  // Good Conduct loops share one bar, and medal bars are drawn as one stack
  if (COUNTED_TYPES.has(d.typeCode)) return [{ ...d, count: n }];
  return Array.from({ length: n }, () => ({ ...d, count: 1 }));
}

function deviceWidth(d: DeviceToken, ribbonW: number, ribbonH: number, scaleFactor: number): number {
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

function isSilverAward(d: DeviceToken): boolean {
  return d.material === 's' && ['olc', 'st', 'stc'].includes(d.typeCode);
}

/** Sort key, from the viewer's left to right. */
function deviceRank(d: DeviceToken): number {
  if (d.typeCode === 'arr') return 0;
  if (d.typeCode === 'hg') return 1;
  if (LETTER_ORDER.includes(d.typeCode)) return 2 + LETTER_ORDER.indexOf(d.typeCode) / 10;
  if (isSilverAward(d)) return 3;
  if (d.typeCode === 'num' || d.typeCode === 'dsk') return 5;
  return 4;
}

/** Place devices side by side, centered on `anchor`, shrinking them if they do not fit. */
function placeInRow(devices: DeviceToken[], anchor: number, space: DeviceSpace): LayoutDevice[] {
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
function placeAroundCenter(devices: DeviceToken[], cx: number, space: DeviceSpace): LayoutDevice[] {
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

  const left: DeviceToken[] = [];
  const right: DeviceToken[] = [];
  if (center.length === 0 && around.length % 2 === 1) center = [around.shift()!];
  around.forEach((d, i) => (i % 2 === 0 ? left.unshift(d) : right.push(d)));

  const span = (row: DeviceToken[]) =>
    row.reduce((sum, d) => sum + space.width(d), 0) + Math.max(0, row.length - 1) * space.gap;
  const centerSpan = span(center);
  const reach = (row: DeviceToken[]) =>
    centerSpan / 2 + (row.length ? span(row) + (center.length ? space.gap : space.gap / 2) : 0);
  const numeralSpan = numerals.length ? span(numerals) + space.gap : 0;

  // Everything shares one size, limited by whichever side is fuller
  const half = (space.max - space.min) / 2;
  const size = Math.min(1, half / reach(left), half / (reach(right) + numeralSpan));

  const out: LayoutDevice[] = [];
  const lay = (row: DeviceToken[], start: number) => {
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
