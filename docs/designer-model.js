/**
 * How the Designer's device form reads and changes a ribbon's decorations.
 *
 * The rack keeps the parsed decorations themselves. Each function returns a new list and
 * changes only the device asked for, so codes the form has no control for survive.
 */

/**
 * `material` is the one this control sets. `isDefault` marks the material that a code
 * without one means, such as "olc2" for bronze.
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
  { type: 'num',  label: 'Numeral', kind: 'text' },
  { type: 'dsk',  label: 'Numbered disk', kind: 'text' },
  { type: 'arr',  label: 'Arrowhead', kind: 'check' },
  { type: 'clsp', label: 'Clasp text', kind: 'text' },
  { type: 'ros',  material: 'g', isDefault: true, label: 'Gold rosettes', kind: 'count' },
  { type: 'ros',  material: 's', label: 'Silver rosettes', kind: 'count' },
  { type: 'ros',  material: 'b', label: 'Bronze rosettes', kind: 'count' },
  { type: 'mid',  label: 'Mention in despatches leaf', kind: 'check' },
  { type: 'mbr',  label: 'Medal bars', kind: 'count' },
];

/** Most copies of a device that the form offers; the renderer draws no more than this */
export const MAX_COUNT = 10;

/** Devices that the position choice applies to */
const POSITIONED = new Set(['olc', 'st', 'stc']);

function matches(control, d) {
  if (d.kind !== 'device' || d.typeCode !== control.type) return false;
  return d.material === control.material || (control.isDefault === true && d.material === undefined);
}

/** The control's value: true/false, a number, or text */
export function getDevice(decorations, control) {
  const found = decorations.filter(d => matches(control, d));
  if (control.kind === 'check') return found.length > 0;
  if (control.kind === 'count') return found.reduce((sum, d) => sum + (d.count ?? 1), 0);
  return found.length > 0 ? String(found[0].param ?? found[0].count ?? '') : '';
}

export function setDevice(decorations, control, value) {
  const first = decorations.findIndex(d => matches(control, d));
  const others = decorations.filter(d => !matches(control, d));
  const text = control.kind === 'text' ? String(value).replace(/[^\p{L}\p{M}\p{N} -]/gu, '').trim() : '';
  if (control.kind === 'text' ? text === '' : !value) return others;

  const device = { kind: 'device', typeCode: control.type };
  if (control.material) device.material = control.material;
  if (control.kind === 'count') device.count = Math.min(Math.trunc(value), MAX_COUNT);
  if (control.kind === 'text') device.param = text;

  // Keep the old position; a new cluster or star joins the others on the ribbon
  let pos;
  if (first !== -1) pos = decorations[first].pos;
  else if (POSITIONED.has(control.type)) pos = getPosition(decorations);
  if (['l', 'c', 'r'].includes(pos)) device.pos = pos;

  const at = first === -1 ? others.length : first;
  return [...others.slice(0, at), device, ...others.slice(at)];
}

/** 'default' leaves the frame to the ribbon, and 'none' hides one it has by default */
export function getFrame(decorations) {
  return decorations.filter(d => d.kind === 'flag').at(-1)?.value ?? 'default';
}

export function setFrame(decorations, value) {
  const devices = decorations.filter(d => d.kind !== 'flag');
  return value === 'default' ? devices : [{ kind: 'flag', key: 'f', value }, ...devices];
}

/** Position of the clusters and stars: 'auto', 'l', 'c', 'r', or 'mixed' */
export function getPosition(decorations) {
  const positioned = decorations.filter(d => d.kind === 'device' && POSITIONED.has(d.typeCode));
  const used = new Set(positioned.map(d => d.pos ?? 'auto'));
  if (used.size > 1) return 'mixed';
  return [...used][0] ?? 'auto';
}

export function setPosition(decorations, value) {
  return decorations.map(d => {
    if (d.kind !== 'device' || !POSITIONED.has(d.typeCode)) return d;
    return { ...d, pos: value === 'auto' ? undefined : value };
  });
}

/** Devices the form has no control for */
export function unlistedDevices(decorations, controls = DEVICE_CONTROLS) {
  return decorations.filter(d => d.kind === 'device' && !controls.some(c => matches(c, d)));
}
