import type { RibbonStars } from '../../types.js';

/**
 * Medal of Honor stars: five white 7/64" stars forming an "M", the middle one centered.
 * Source: MIL-DTL-11589/83. The sheet's spacing between stars could not be read, so
 * that part is estimated.
 */
export const MOH_STARS: RibbonStars = {
  color: '$white',
  diameter: 7,
  at: [[0.27, 0.68], [0.37, 0.3], [0.5, 0.5], [0.63, 0.3], [0.73, 0.68]],
};
