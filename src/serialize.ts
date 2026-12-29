import type { Decoration, RackSpec, RibbonRef, RibbonToken, Row } from './types.js';

/**
 * Writes a rack as a RackSpec string: the reverse of parse(). Parsing the result gives the
 * same rack back, including the parts this version does not know. Display mode, spacing, texture
 * and ribbon widths are left out when they are the default.
 */
export function serialize(rack: RackSpec): string {
  const { br, ut, dm, rw, ra, sp, tx, wd } = rack.header;
  const parts: string[] = [rack.version, `br:${br}`, `ut:${ut}`];
  if (dm !== 'full') parts.push(`dm:${dm}`);
  parts.push(`rw:${rw}`, `ra:${ra}`);
  if (sp !== 0) parts.push(`sp:${sp}`);
  if (tx !== 'grille') parts.push(`tx:${tx}`);
  if (wd === 'even') parts.push('wd:even');
  parts.push(...(rack.unknownFields ?? []));
  parts.push(serializeRows(rack.leftRows));
  const unknownBlocks = rack.unknownBlocks ?? [];
  if (rack.rightRows) parts.push(serializeRows(rack.rightRows));
  else if (unknownBlocks.length > 0) parts.push(''); // holds the right breast's place
  parts.push(...unknownBlocks);
  return parts.join(';');
}

function serializeRows(rows: Row[]): string {
  return rows.map(row => row.map(serializeRibbon).join(',')).join('|');
}

function serializeRibbon({ ref, decorations, unknown = [] }: RibbonToken): string {
  const base = serializeRef(ref);
  const list = [...decorations.map(serializeDecoration), ...unknown];
  return list.length > 0 ? `${base}~${list.join('.')}` : base;
}

function serializeRef(ref: RibbonRef): string {
  if (ref.kind === 'slug') return ref.id;
  return `[${ref.stripes.map(s => `${s.palette ? `$${s.palette}` : s.unknownColor ?? s.color}=${s.width}`).join('_')}]`;
}

export function serializeDecoration(d: Decoration): string {
  if (d.kind === 'flag') return `@${d.key}:${d.value}`;
  const pos = d.pos ? `@${d.pos}` : '';
  if (d.param !== undefined) return `${d.typeCode}${d.material ?? ''}:${d.param}${pos}`;
  return `${d.typeCode}${d.material ?? ''}${d.count ?? ''}${pos}`;
}
