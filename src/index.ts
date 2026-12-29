export { parse } from './parser.js';
export { arrange } from './arrange.js';
export type { ArrangeOptions } from './arrange.js';
export { encode } from './encode.js';
export type { Award, AwardList } from './encode.js';
export { serialize, serializeDecoration } from './serialize.js';
export { renderLayout } from './renderer.js';
export { loadRegistry, mergeRegistry, addCollections, resolveSlug, getDefaultRegistry } from './registry.js';
export { ALL_RIBBONS, US, checkCollection, expandCollection } from './collections.js';
export { PALETTE } from './palette.js';
export { drawArtwork } from './artwork.js';
export { checkDesigns } from './official.js';
export type { OfficialBranch, OfficialColor, OfficialDesigns, OfficialDevice, OfficialRibbon } from './official.js';

export type {
  RackSpec,
  Header,
  Row,
  RibbonToken,
  RibbonRef,
  SlugRef,
  InlineStripeRef,
  Stripe,
  Decoration,
  FlagToken,
  DeviceToken,
  Branch,
  BranchRows,
  Collection,
  CollectionDevice,
  DeviceStack,
  CollectionRibbon,
  Material,
  RibbonSize,
  DeviceStyle,
  RegistryEntry,
  RegistryStripe,
  RibbonArtwork,
  RibbonStars,
  RenderOptions,
  ParseError,
  ParseErrorCode,
} from './types.js';
export type { WarningCode, WarningHandler } from './warnings.js';
export { RackSpecParseError } from './types.js';

// Convenience: parse + render in one call
import { parse } from './parser.js';
import { renderLayout } from './renderer.js';
import { type AwardList, encode } from './encode.js';
import { type WarningCode, warn, withWarnings } from './warnings.js';
import type { RenderOptions } from './types.js';

/**
 * Read a RackSpec DSL v1 string, or a list of awards, and return an SVG string.
 *
 * @param spec  RackSpec DSL string (raw or base64url-encoded), or an unsorted list of awards (see `encode`)
 * @param options  Optional collections, registry overrides, scale factor and warning handler
 * @returns  Complete `<svg>…</svg>` string
 */
export function renderSpec(spec: string | AwardList, options?: RenderOptions): string {
  return withWarnings(options?.onWarning, () => {
    if (typeof spec === 'string') return renderLayout(parse(spec, { collections: options?.collections }), options);
    // The awards are in order once they are encoded. Drawing reports these again.
    const drawn = new Set<WarningCode>(['UNKNOWN_RIBBON', 'GROUP_LIMIT']);
    const text = encode(spec, { ...options, onWarning: (message, code) => { if (!drawn.has(code)) warn(code, message); } });
    return renderLayout(parse(text, { collections: options?.collections }), { ...options, arrange: false });
  });
}

/** Primary entry point: parse a RackSpec DSL string and return SVG. */
export { renderSpec as render };
