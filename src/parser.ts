import type {
  Collection,
  RackSpec,
  Header,
  Row,
  RibbonToken,
  RibbonRef,
  Decoration,
  FlagToken,
  DeviceToken,
  UniformType,
  DisplayMode,
  RowAlignment,
  RowSpacing,
  TextureCode,
} from './types.js';
import { RackSpecParseError } from './types.js';
import { type LoadedCollection, loadCollections } from './collections.js';
import { paletteColor } from './palette.js';
import { parseStripes } from './stripes.js';
import { DEVICE_CODES } from './device-codes.js';
import { type WarningHandler, warn, withWarnings } from './warnings.js';

// ─── Header field regex (SPEC.md §2) ────────────────────────────────────────────────

/** Ribbons never have a colon this early, so any part like this is a field, known or not */
const HEADER_FIELD_RE = /^([A-Za-z0-9-]+)\s*:([^]*)$/;
const BRANCH_RE = /^[a-z0-9-]+$/;
const SLUG_CHARS_RE = /^[a-z0-9-]+$/;

/** Far longer than any real rack. Keeps a rack from a link from freezing the page (SPEC.md §7.1). */
const MAX_LENGTH = 10_000;

// ─── Public entry point ───────────────────────────────────────────────────────

export interface ParseOptions {
  /** Collections whose colors the rack can name, besides the built-in US one */
  collections?: Collection[];
  onWarning?: WarningHandler;
}

export function parse(input: string, options: ParseOptions = {}): RackSpec {
  const colorOf = colorResolver(loadCollections(options.collections ?? []));
  return withWarnings(options.onWarning, () => parseSpec(input, colorOf));
}

type ColorOf = (ref: string) => string;

function parseSpec(input: string, colorOf: ColorOf): RackSpec {
  // Support base64url-encoded input (SPEC.md §1.1)
  const raw = maybeDecodeBase64url(input);
  if (raw.length > MAX_LENGTH) {
    throw new RackSpecParseError(
      'TOO_LONG',
      `The rack is ${raw.length} characters long. The most allowed is ${MAX_LENGTH}.`,
    );
  }

  const tokens = raw.split(';').map(t => t.trim());

  // SPEC.md §1 — version must be first token
  if (tokens[0] !== 'rack/v1') {
    throw new RackSpecParseError(
      'UNKNOWN_VERSION',
      `Unrecognized version token "${tokens[0]}". Only "rack/v1" is supported.`,
    );
  }

  // Consume header fields until we hit a non-header token
  let i = 1;
  const fields = new Map<string, string>();
  const unknownFields: string[] = [];
  for (; i < tokens.length; i++) {
    const match = HEADER_FIELD_RE.exec(tokens[i]);
    if (!match) break;
    const key = match[1];
    const value = match[2].trim();
    if (HEADER_KEYS.has(key)) {
      fields.set(key, value);
    } else {
      warn('UNKNOWN_FIELD', `Unknown header field "${key}:${value}" was ignored.`);
      unknownFields.push(`${key}:${value}`);
    }
  }

  // SPEC.md §2 — br is required
  const branch = fields.get('br');
  if (branch === undefined || !BRANCH_RE.test(branch)) {
    throw new RackSpecParseError(
      'MISSING_BR',
      branch === undefined
        ? "Required header field 'br' is missing."
        : `Header field 'br' cannot be "${branch}". It takes a-z, 0-9 and -, such as us-army.`,
    );
  }

  const header = buildHeader(branch, fields);

  // Remaining tokens are row blocks separated by ';'
  const leftRows = parseRowBlock(tokens[i] ?? '', colorOf);
  if (leftRows.length === 0) {
    throw new RackSpecParseError('EMPTY_ROW_BLOCK', 'The rack has no ribbons in its main rows.');
  }
  const rightRows = parseRowBlock(tokens[i + 1] ?? '', colorOf);

  const unknownBlocks = tokens.slice(i + 2).filter(t => t.length > 0);
  if (unknownBlocks.length > 0) {
    warn('EXTRA_BLOCK', `Only two row blocks are supported (left and right breast), so these were ignored: "${unknownBlocks.join(';')}".`);
  }

  return {
    version: 'rack/v1',
    header,
    leftRows,
    rightRows: rightRows.length > 0 ? rightRows : undefined,
    ...(unknownFields.length > 0 && { unknownFields }),
    ...(unknownBlocks.length > 0 && { unknownBlocks }),
  };
}

// ─── Header builder ───────────────────────────────────────────────────────────

/** Accepted values per field. `br` is checked on its own. */
const HEADER_VALUES = {
  ut: ['service', 'dress', 'mess', 'parade', 'working', 'digital'],
  dm: ['full', 'top3', 'fav9', 'mini', 'mini-full'],
  rw: ['3', '4'],
  ra: ['c', 'l', 'r'],
  sp: ['0', '1', '2'],
  tx: ['flat', 'grille'],
};
const HEADER_KEYS = new Set(['br', ...Object.keys(HEADER_VALUES)]);

function buildHeader(br: string, fields: Map<string, string>): Header {
  for (const [key, accepted] of Object.entries(HEADER_VALUES)) {
    const value = fields.get(key);
    if (value !== undefined && !accepted.includes(value)) {
      warn('INVALID_FIELD_VALUE', `"${key}:${value}" is not valid, so the default is used. Accepted: ${accepted.join(', ')}.`);
    }
  }
  return {
    br,
    ut: parseUniformType(fields.get('ut')),
    dm: parseDisplayMode(fields.get('dm')),
    rw: fields.get('rw') === '4' ? 4 : 3,
    ra: parseRowAlignment(fields.get('ra')),
    sp: parseRowSpacing(fields.get('sp')),
    tx: fields.get('tx') === 'flat' ? 'flat' : 'grille',
  };
}

function parseUniformType(v: string | undefined): UniformType {
  const valid: UniformType[] = ['service', 'dress', 'mess', 'parade', 'working', 'digital'];
  return valid.includes(v as UniformType) ? (v as UniformType) : 'service';
}

function parseDisplayMode(v: string | undefined): DisplayMode {
  const valid: DisplayMode[] = ['full', 'top3', 'fav9', 'mini', 'mini-full'];
  return valid.includes(v as DisplayMode) ? (v as DisplayMode) : 'full';
}

function parseRowAlignment(v: string | undefined): RowAlignment {
  return v === 'l' || v === 'r' ? v : 'c';
}

function parseRowSpacing(v: string | undefined): RowSpacing {
  if (v === '1') return 1;
  if (v === '2') return 2;
  return 0;
}

// ─── Row block / ribbon token parsing ────────────────────────────────────────

/** Empty rows and ribbons, such as those a stray comma leaves, are skipped */
function parseRowBlock(block: string, colorOf: ColorOf): Row[] {
  return block.split('|').map(row => parseRow(row, colorOf)).filter(row => row.length > 0);
}

function parseRow(rowStr: string, colorOf: ColorOf): Row {
  return rowStr.split(',').filter(t => t.trim().length > 0).map(token => parseRibbonToken(token, colorOf));
}

function parseRibbonToken(tokenStr: string, colorOf: ColorOf): RibbonToken {
  const tildeIdx = tokenStr.indexOf('~');
  const refStr = tildeIdx === -1 ? tokenStr : tokenStr.slice(0, tildeIdx);
  const decorStr = tildeIdx === -1 ? '' : tokenStr.slice(tildeIdx + 1);

  const ref = parseRibbonRef(refStr.trim(), colorOf);
  const { decorations, unknown } = parseDecorationList(decorStr);

  return { ref, decorations, ...(unknown.length > 0 && { unknown }) };
}

// ─── Ribbon reference parsing ─────────────────────────────────────────────────

function parseRibbonRef(refStr: string, colorOf: ColorOf): RibbonRef {
  if (refStr.startsWith('[')) {
    return { kind: 'inline', stripes: parseStripes(refStr, colorOf) };
  }
  // Slug ID — validate characters (SPEC.md §4.1)
  if (!SLUG_CHARS_RE.test(refStr)) {
    throw new RackSpecParseError(
      'INVALID_SLUG_CHARS',
      `Invalid characters in slug ID "${refStr}". Only [a-z0-9-] are allowed.`,
    );
  }
  return { kind: 'slug', id: refStr };
}

/** Hex value of a color that is not written as hex */
function colorResolver(collections: LoadedCollection[]) {
  return (ref: string): string => {
    const name = ref.startsWith('$') ? ref.slice(1) : '';
    const hex = paletteColor(name) ?? collections.find(c => c.colors.has(name))?.colors.get(name);
    if (hex) return hex;
    warn('UNKNOWN_COLOR', `Unknown color "${ref}", drawn as #CCCCCC.`);
    return '#CCCCCC';
  };
}

// ─── Decoration list parsing ──────────────────────────────────────────────────

function parseDecorationList(decorStr: string): { decorations: Decoration[]; unknown: string[] } {
  const decorations: Decoration[] = [];
  const unknown: string[] = [];
  for (const token of decorStr.split('.').map(p => p.trim())) {
    if (token === '') continue;
    const decoration = parseFlagToken(token) ?? parseDeviceToken(token);
    if (decoration) {
      decorations.push(decoration);
    } else {
      warn('UNKNOWN_DECORATION', `Could not read decoration "${token}" — skipping.`);
      unknown.push(token);
    }
  }
  return { decorations, unknown };
}

const FLAG_RE = /^@f:(gold|silver|none)$/;

function parseFlagToken(token: string): FlagToken | null {
  const match = FLAG_RE.exec(token);
  return match && { kind: 'flag', key: 'f', value: match[1] as FlagToken['value'] };
}

// Codes that can carry a material letter, longest first so that "stc" is tried before "st"
const CODES_WITH_MATERIAL = [...DEVICE_CODES]
  .filter(([, device]) => device.material)
  .map(([code]) => code)
  .sort((a, b) => b.length - a.length);

const TEXT_DEVICE_RE = /^([a-z]{2,12}):([A-Za-z0-9-]+)(?:@([clr]))?$/;
const MATERIAL_DEVICE_RE = new RegExp(`^(${CODES_WITH_MATERIAL.join('|')})([bsgw]?)([1-9]\\d*)?(?:@([clr]))?$`);
const PLAIN_DEVICE_RE = /^([a-z]{2,12})([1-9]\d*)?(?:@([clr]))?$/;

const MAX_COUNT = 9999;

function readCount(digits: string | undefined): number | undefined {
  if (!digits) return undefined;
  if (Number(digits) <= MAX_COUNT) return Number(digits);
  warn('TOO_MANY_DEVICES', `Device count ${digits} is too large, so it was read as ${MAX_COUNT}.`);
  return MAX_COUNT;
}

function parseDeviceToken(token: string): DeviceToken | null {
  const withText = TEXT_DEVICE_RE.exec(token);
  if (withText) {
    const [, typeCode, param, pos] = withText;
    return { kind: 'device', typeCode, param, pos: pos as DeviceToken['pos'] };
  }

  const withMaterial = MATERIAL_DEVICE_RE.exec(token);
  if (withMaterial) {
    const [, typeCode, material, count, pos] = withMaterial;
    return {
      kind: 'device',
      typeCode,
      material: (material || undefined) as DeviceToken['material'],
      count: readCount(count),
      pos: pos as DeviceToken['pos'],
    };
  }

  // Codes this version does not know are read too, so that they can be written back
  const plain = PLAIN_DEVICE_RE.exec(token);
  if (plain) {
    const [, typeCode, count, pos] = plain;
    return { kind: 'device', typeCode, count: readCount(count), pos: pos as DeviceToken['pos'] };
  }
  return null;
}

// ─── Base64url decode (SPEC.md §1.1) ─────────────────────────────────────────────────

function maybeDecodeBase64url(input: string): string {
  if (input.startsWith('rack/v')) return input;
  try {
    // base64url → base64
    const b64 = input.replace(/-/g, '+').replace(/_/g, '/');
    const decoded = new TextDecoder().decode(Uint8Array.from(atob(b64), c => c.charCodeAt(0)));
    if (decoded.startsWith('rack/v')) return decoded;
  } catch {
    // not base64 — treat as raw
  }
  return input;
}
