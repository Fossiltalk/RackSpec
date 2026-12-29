import type { RackSpec, Row } from './types.js';
import { warn } from './warnings.js';

const TOP_COUNT = 3;
const FAVORITE_COUNT = 9;

/**
 * The main rows to draw for the rack's display mode (SPEC.md §2.2). Ribbons are written in
 * precedence order, so the first ones listed are the senior ones.
 */
export function applyDisplayMode(rack: RackSpec): Row[] {
  const { ut, dm } = rack.header;
  const ribbons = rack.leftRows.flat();
  const miniature = dm === 'mini' || dm === 'mini-full';

  if (miniature) {
    warn('DISPLAY', `Miniature medals (dm:${dm}) cannot be drawn yet, so ribbon bars are shown.`);
  } else if (ut === 'mess') {
    warn('DISPLAY', 'Mess uniforms (ut:mess) take miniature medals (dm:mini), not ribbon bars.');
  }
  if (ut === 'working') warn('DISPLAY', 'Ribbons are not worn on working uniforms (ut:working).');

  if (dm === 'fav9' && ribbons.length > FAVORITE_COUNT) {
    warn('DISPLAY', `dm:fav9 allows up to ${FAVORITE_COUNT} ribbons, and this rack has ${ribbons.length}.`);
  }
  return dm === 'top3' ? [ribbons.slice(0, TOP_COUNT)] : rack.leftRows;
}
