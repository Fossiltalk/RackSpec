import type { Collection, RackSpec, RegistryEntry, RibbonToken, Row } from './types.js';
import { type Registry, addCollections, getDefaultRegistry, mergeRegistry } from './registry.js';
import { type WarningHandler, warn, withWarnings } from './warnings.js';

/** Stands for every award that a branch's order of precedence does not list */
export const OTHER_AWARDS = '*';

export interface ArrangeOptions {
  /** Collections with the rack's branch and ribbons, besides the built-in US one */
  collections?: Collection[];
  /** Single extra ribbons, as for `render` */
  registry?: RegistryEntry[];
  onWarning?: WarningHandler;
}

/**
 * Whether `render` puts a rack in order before it draws it, when its `arrange` option is left out. Change it
 * here and in SPEC.md §9.4.
 */
export const ARRANGE_BY_DEFAULT = false;

/**
 * The same rack with its ribbons in its branch's order of precedence, in rows of `rw` with the short row
 * where the branch wears it, and with the awards that go on the right breast there (SPEC.md §9.4). `render`
 * does it only when asked to.
 *
 * Awards of equal rank keep the order they were in, and the ribbons are the same objects. A rack whose
 * branch has no order of precedence is returned as it was.
 */
export function arrange(rack: RackSpec, options: ArrangeOptions = {}): RackSpec {
  return withWarnings(options.onWarning, () => arrangeWith(rack, registryFor(options)));
}

export const registryFor = ({ collections = [], registry = [] }: ArrangeOptions): Registry =>
  mergeRegistry(addCollections(getDefaultRegistry(), collections), registry);

/** `refill` puts the ribbons in new rows even if there is no order of precedence */
export function arrangeWith(rack: RackSpec, registry: Registry, refill = false): RackSpec {
  const { br, rw } = rack.header;
  const branch = registry.branches.get(br);
  const ranks = branch?.precedence;
  if (!ranks) {
    warn('NO_PRECEDENCE', `There is no order of precedence for "br:${br}", so the ribbons stay in the order given.`);
    if (!refill) return rack;
  }

  const onRight = ({ ref }: RibbonToken) => ref.kind === 'slug' && codesOf(ref.id, registry).some(code => branch?.rightBreast.has(code));
  let main = rack.leftRows.flat().filter(token => !onRight(token));
  let right = [...rack.leftRows.flat().filter(onRight), ...(rack.rightRows ?? []).flat()];
  if (main.length === 0) {
    warn('DISPLAY', `Every ribbon in the main rows goes on the right breast for "br:${br}", but a rack needs main rows, so they stay.`);
    main = rack.leftRows.flat();
    right = (rack.rightRows ?? []).flat();
  }

  // Unlisted awards come last if the list does not say where they go
  const last = ranks?.get(OTHER_AWARDS) ?? ranks?.size ?? 0;
  const block = (tokens: Row, upper?: number[]): Row[] => {
    const ribbons = tokens.map(token => ({ token, rank: (ranks && rankOf(token, ranks, registry)) ?? last }));
    ribbons.sort((a, b) => a.rank - b.rank);
    return fillRows(ribbons.map(r => r.token), rw, branch?.shortRow, upper);
  };
  return { ...rack, leftRows: block(main, lapelRows(rack.header, branch)), rightRows: right.length > 0 ? block(right) : undefined };
}

/** A ribbon's code, and the one of the ribbon that it is a second code for */
function codesOf(id: string, registry: Registry): string[] {
  const { aliasOf } = registry.entries.get(id) ?? {};
  return aliasOf ? [id, aliasOf] : [id];
}

/** Place in the order of precedence, 0 for the highest, or undefined for an award that it does not list */
function rankOf({ ref }: RibbonToken, ranks: Map<string, number>, registry: Registry): number | undefined {
  if (ref.kind !== 'slug') return undefined;
  return codesOf(ref.id, registry).map(code => ranks.get(code)).find(rank => rank !== undefined);
}

/** Reports the first award that is worn before a higher one. Awards that are not listed are passed over. */
export function warnOutOfOrder(rack: RackSpec, registry: Registry): void {
  const ranks = registry.branches.get(rack.header.br)?.precedence;
  if (!ranks) return;
  for (const rows of [rack.leftRows, rack.rightRows ?? []]) {
    let previous: { id: string; rank: number } | undefined;
    for (const token of rows.flat()) {
      const rank = rankOf(token, ranks, registry);
      if (rank === undefined || token.ref.kind !== 'slug') continue;
      const { id } = token.ref;
      if (previous && rank < previous.rank) {
        warn('OUT_OF_ORDER', `"${id}" ranks above "${previous.id}" for "br:${rack.header.br}", but comes after it.`);
        break;
      }
      previous = { id, rank };
    }
  }
}

/** Reports awards that are worn beside higher ones of their group, although the branch wears only the highest */
export function warnGroupLimits(rack: RackSpec, registry: Registry): void {
  const { br } = rack.header;
  const worn = [...rack.leftRows, ...(rack.rightRows ?? [])].flat().flatMap(({ ref }) => (ref.kind === 'slug' ? [ref.id] : []));
  for (const { name, awards, most } of registry.branches.get(br)?.groups ?? []) {
    const members = new Set(worn.map(id => codesOf(id, registry).find(code => awards.includes(code))));
    const extra = awards.filter(award => members.has(award)).slice(most);
    if (extra.length === 0) continue;
    warn('GROUP_LIMIT', `Only the ${most === 1 ? 'highest award' : `${most} highest awards`} of "${name}" ${most === 1 ? 'is' : 'are'} worn for "br:${br}", so ${extra.map(id => `"${id}"`).join(', ')} should be left out.`);
  }
}

/** The most ribbons in each upper row of the main block, or none if the rack need not stay clear of the lapel */
export const lapelRows = ({ ra }: RackSpec['header'], branch?: { lapel: number[] }): number[] => (ra === 'tr' && branch?.lapel) || [];

/**
 * Puts ribbons in as few rows as will hold them. All are full but one, which is at the top or the bottom.
 * `upper` has the most ribbons for each of the first rows, where that is less than `perRow`.
 */
export function fillRows(ribbons: Row, perRow: number, shortRow: 'top' | 'bottom' = 'top', upper: number[] = []): Row[] {
  const lengths: number[] = [];
  let room = 0;
  while (room < ribbons.length) {
    const most = Math.min(perRow, upper[lengths.length] ?? perRow);
    lengths.push(most);
    room += most;
  }

  // There is this much too much room. Every row keeps at least one ribbon.
  let spare = room - ribbons.length;
  const order = lengths.map((_, i) => (shortRow === 'top' ? i : lengths.length - 1 - i));
  for (const i of order) {
    const less = Math.min(spare, lengths[i]! - 1);
    lengths[i]! -= less;
    spare -= less;
  }
  let start = 0;
  return lengths.map(n => ribbons.slice(start, (start += n)));
}
