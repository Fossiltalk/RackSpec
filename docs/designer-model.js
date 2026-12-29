/**
 * How the Designer's device form reads and changes a ribbon's decorations.
 *
 * The rack keeps the parsed decorations themselves, and the form has a line for each. Every function returns a
 * new list and changes only the line asked for, so no device is lost by editing another.
 */

/**
 * `material` is the one this control sets. `isDefault` marks the material that a code
 * without one means, such as "olc2" for bronze. `start` is the text of a new device that needs one.
 */
export const DEVICE_CONTROLS = [
  { type: 'vd',  label: 'V device (Valor)',     kind: 'check' },
  { type: 'cd',  label: 'C device (Combat)',    kind: 'check' },
  { type: 'rd',  label: 'R device (Remote)',    kind: 'check' },
  { type: 'od',  label: 'O device',             kind: 'check' },
  { type: 'md',  label: 'M device (Mobilized)', kind: 'check' },
  { type: 'olc', material: 'b', isDefault: true, label: 'Bronze oak leaf clusters', kind: 'count' },
  { type: 'olc', material: 's', label: 'Silver oak leaf clusters', kind: 'count' },
  { type: 'stc', material: 'b', isDefault: true, label: 'Bronze 3/16" stars', kind: 'count' },
  { type: 'stc', material: 's', label: 'Silver 3/16" stars', kind: 'count' },
  { type: 'st',  material: 'g', isDefault: true, label: 'Gold 5/16" stars', kind: 'count' },
  { type: 'st',  material: 's', label: 'Silver 5/16" stars', kind: 'count' },
  { type: 'st',  material: 'b', label: 'Bronze 5/16" stars', kind: 'count' },
  { type: 'hg',  material: 'b', isDefault: true, label: 'Bronze hourglasses', kind: 'count' },
  { type: 'hg',  material: 's', label: 'Silver hourglasses', kind: 'count' },
  { type: 'hg',  material: 'g', label: 'Gold hourglasses', kind: 'count' },
  { type: 'knt', material: 'b', isDefault: true, label: 'Bronze knots', kind: 'count' },
  { type: 'knt', material: 's', label: 'Silver knots', kind: 'count' },
  { type: 'knt', material: 'g', label: 'Gold knots', kind: 'count' },
  { type: 'num',  label: 'Numeral', kind: 'text', start: '2' },
  { type: 'dsk',  label: 'Numbered disk', kind: 'text', start: '10' },
  { type: 'arr',  label: 'Arrowhead', kind: 'check' },
  { type: 'clsp', label: 'Clasp text', kind: 'text', start: 'TEXT' },
  { type: 'ros',  material: 'g', isDefault: true, label: 'Gold rosettes', kind: 'count' },
  { type: 'ros',  material: 's', label: 'Silver rosettes', kind: 'count' },
  { type: 'ros',  material: 'b', label: 'Bronze rosettes', kind: 'count' },
  { type: 'mid',  label: 'Mention in despatches leaf', kind: 'check' },
  { type: 'mbr',  label: 'Medal bars', kind: 'count' },
];

/** Most copies of a device that the form offers; the renderer draws no more than this */
export const MAX_COUNT = 10;

function matches(control, d) {
  if (d.kind !== 'device' || d.typeCode !== control.type) return false;
  return d.material === control.material || (control.isDefault === true && d.material === undefined);
}

/** The control for a device, or undefined if the form can only move or remove it */
export const controlOf = (d, controls = DEVICE_CONTROLS) => controls.find(control => matches(control, d));

/** A device's count or text, as the form shows it */
export const getValue = (d, control) => (control.kind === 'text' ? String(d.param ?? d.count ?? '') : d.count ?? 1);

/** Adds a device. One more of a kind that is already there without a position of its own raises its count. */
export function addDevice(decorations, control) {
  const same = decorations.findIndex(d => matches(control, d) && !d.pos);
  if (same !== -1 && control.kind === 'count') return setValue(decorations, same, control, getValue(decorations[same], control) + 1);
  if (same !== -1 && control.kind === 'check') return decorations;
  const device = { kind: 'device', typeCode: control.type };
  if (control.material) device.material = control.material;
  if (control.kind === 'count') device.count = 1;
  if (control.kind === 'text') device.param = control.start;
  return [...decorations, device];
}

/** Changes the count or text of the device at `index`. A value that a rack cannot hold changes nothing. */
export function setValue(decorations, index, control, value) {
  const change = {};
  if (control.kind === 'count') {
    const count = Math.min(Math.trunc(Number(value)), MAX_COUNT);
    if (!(count >= 1)) return decorations;
    change.count = count;
  } else {
    const text = String(value).replace(/[^\p{L}\p{M}\p{N} -]/gu, '').trim().replace(/ +/g, ' ');
    if (text === '') return decorations;
    Object.assign(change, { param: text, count: undefined });
  }
  return decorations.map((d, i) => (i === index ? { ...d, ...change } : d));
}

/** Places the device at `index` on the left, center or right ('l', 'c', 'r'), or where the branch does ('') */
export const setPosition = (decorations, index, pos) =>
  decorations.map((d, i) => (i === index ? { ...d, pos: pos || undefined } : d));

export const removeDevice = (decorations, index) => decorations.filter((_, i) => i !== index);

/** 'default' leaves the frame to the ribbon, and 'none' hides one it has by default */
export function getFrame(decorations) {
  return decorations.filter(d => d.kind === 'flag').at(-1)?.value ?? 'default';
}

export function setFrame(decorations, value) {
  const devices = decorations.filter(d => d.kind !== 'flag');
  return value === 'default' ? devices : [{ kind: 'flag', key: 'f', value }, ...devices];
}
