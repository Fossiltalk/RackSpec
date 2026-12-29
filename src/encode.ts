import type { Header, RibbonToken } from './types.js';
import { RackSpecParseError } from './types.js';
import { type ArrangeOptions, arrangeWith, registryFor, warnGroupLimits } from './arrange.js';
import { MAX_LENGTH, parse } from './parser.js';
import type { Registry } from './registry.js';
import { serialize } from './serialize.js';
import { suggestRibbon } from './suggest.js';
import { warn, withWarnings } from './warnings.js';

/** One award, as in a rack ("army-bsm~olcb1.vd"), or with its devices in a list */
export type Award = string | { ribbon: string; devices?: string[] };

/** What someone has earned, in any order (SPEC.md §9.5) */
export interface AwardList {
  /** Value of `br`: the country and branch, such as "us-army" */
  branch: string;
  awards: Award[];
  /** The other header fields. `rw` starts as the branch's usual row length. */
  header?: Partial<Omit<Header, 'br'>>;
}

/**
 * Writes a finished rack from an unsorted list of awards of any length. All that it knows about a branch
 * comes from the branch's collection.
 *
 * No award is ever left out. A list that does not fit in a rack is a `TOO_LONG` error.
 */
export function encode(list: AwardList, options: ArrangeOptions = {}): string {
  return withWarnings(options.onWarning, () => {
    const registry = registryFor(options);
    const header = { br: list.branch, rw: registry.branches.get(list.branch)?.rowLength, ...list.header };
    // A separator in a value would start another part of the rack
    const fields = Object.entries({ ...header, br: list.branch }).filter(([, value]) => value !== undefined)
      .map(([key, value]) => `${key}:${String(value).replace(/;/g, ' ')};`).join('');
    // Reading the header with one stand-in ribbon reports its mistakes. No awards is an error, as in any rack.
    const rack = parse(`rack/v1;${fields}${list.awards.length > 0 ? 'x' : ''}`);

    const awards = list.awards.map(award => readAward(award, options));
    reportAwards(awards, list.branch, registry);
    const unsorted = { ...rack, leftRows: [awards] };
    warnGroupLimits(unsorted, registry);
    const text = serialize(arrangeWith(unsorted, registry, true));
    if (text.length > MAX_LENGTH) {
      throw new RackSpecParseError(
        'TOO_LONG',
        `These ${awards.length} awards need ${text.length} characters, and a rack can have ${MAX_LENGTH}. None were left out: use fewer awards, or several racks.`,
      );
    }
    return text;
  });
}

function readAward(award: Award, { collections }: ArrangeOptions): RibbonToken {
  const { ribbon, devices = [] } = typeof award === 'string' ? { ribbon: award } : award;
  const text = devices.length > 0 ? `${ribbon}~${devices.join('.')}` : ribbon;
  // These would make it several awards, none, or a header field
  if (typeof text !== 'string' || /[;|,]|^\s*(~|$)|^\s*[A-Za-z0-9-]+\s*:/.test(text)) {
    throw new RackSpecParseError('INVALID_SLUG_CHARS', `"${text}" is not one award, such as "army-bsm~olcb1".`);
  }
  return parse(`rack/v1;br:x;${text}`, { collections }).leftRows[0]![0]!;
}

/** Codes that no collection has, and awards that are given twice. Both stay in the rack. */
function reportAwards(awards: RibbonToken[], branch: string, registry: Registry): void {
  const ranks = registry.branches.get(branch)?.precedence;
  const seen = new Map<string, string>();
  for (const { ref } of awards) {
    if (ref.kind !== 'slug') continue;
    const { id } = ref;
    const entry = registry.entries.get(id);
    if (!entry) {
      const suggestion = suggestRibbon(id, registry.entries.values(), branch);
      warn('UNKNOWN_RIBBON', `Unknown ribbon "${id}" was kept, with the awards that have no rank.${suggestion ? ` Did you mean "${suggestion}"?` : ''}`);
    }
    // Two codes are one award, unless they rank or look different, as the classes of an order do
    const original = registry.entries.get(entry?.aliasOf ?? '');
    const same = original && !ranks?.has(id) && JSON.stringify(original.devices ?? []) === JSON.stringify(entry!.devices ?? []);
    const award = same ? original.id : id;
    const first = seen.get(award);
    if (first === undefined) seen.set(award, id);
    else warn('DUPLICATE_AWARD', `"${id}" ${first === id ? 'is given twice' : `is the same award as "${first}"`}. Both were kept, but a repeat award is usually worn as a device.`);
  }
}
