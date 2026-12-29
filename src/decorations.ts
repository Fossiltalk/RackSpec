import type { Decoration, DeviceToken, FlagToken } from './types.js';
import type { LoadedDevice } from './collections.js';
import { DEVICE_CODES } from './device-codes.js';
import { warn } from './warnings.js';

// ─── Decoration list parsing ──────────────────────────────────────────────────

export function parseDecorationList(decorStr: string, materialDevice: RegExp): { decorations: Decoration[]; unknown: string[] } {
  const decorations: Decoration[] = [];
  const unknown: string[] = [];
  for (const token of decorStr.split('.').map(p => p.trim())) {
    if (token === '') continue;
    const decoration = parseFlagToken(token) ?? parseDeviceToken(token, materialDevice);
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

const codesWith = (feature: 'material' | 'text') =>
  [...DEVICE_CODES].filter(([, device]) => device.material && device[feature]).map(([code]) => code);

/** Matches devices that can carry a material letter, longest first so that "stc" is tried before "st" */
export function materialDevicePattern(devices: Map<string, LoadedDevice>[]): RegExp {
  const added = devices.flatMap(map => [...map].filter(([, d]) => d.materials.length > 0).map(([type]) => type));
  const codes = [...codesWith('material'), ...added].sort((a, b) => b.length - a.length);
  return new RegExp(`^(${codes.join('|')})([bsgw]?)([1-9]\\d*)?(?:@([clr]))?$`);
}

const TEXT_MATERIAL_RE = new RegExp(`^(${codesWith('text').join('|')})([bsgw])$`);
const TEXT_DEVICE_RE = /^([a-z]{2,12}|[a-z0-9]+-[a-z]+):([\p{L}\p{M}\p{N}-]+(?: +[\p{L}\p{M}\p{N}-]+)*)(?:@([clr]))?$/u;
const PLAIN_DEVICE_RE = /^([a-z]{2,12}|[a-z0-9]+-[a-z]+)([1-9]\d*)?(?:@([clr]))?$/;

const MAX_COUNT = 9999;

function readCount(digits: string | undefined): number | undefined {
  if (!digits) return undefined;
  if (Number(digits) <= MAX_COUNT) return Number(digits);
  warn('TOO_MANY_DEVICES', `Device count ${digits} is too large, so it was read as ${MAX_COUNT}.`);
  return MAX_COUNT;
}

function parseDeviceToken(token: string, materialDevice: RegExp): DeviceToken | null {
  const withText = TEXT_DEVICE_RE.exec(token);
  if (withText) {
    const [, type, param, pos] = withText;
    const withLetter = DEVICE_CODES.has(type) ? undefined : TEXT_MATERIAL_RE.exec(type);
    const [, typeCode, material] = withLetter ?? [type, type];
    return { kind: 'device', typeCode, material: material as DeviceToken['material'], param, pos: pos as DeviceToken['pos'] };
  }

  const withMaterial = materialDevice.exec(token);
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
