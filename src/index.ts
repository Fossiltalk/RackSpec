export { parse } from './parser.js';
export { serialize, serializeDecoration } from './serialize.js';
export { renderLayout } from './renderer.js';
export { loadRegistry, mergeRegistry, resolveSlug, getDefaultRegistry } from './registry.js';
export { ALL_RIBBONS } from './data/ribbons/index.js';
export { PALETTE } from './data/palette.js';
export { drawArtwork } from './artwork.js';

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
import { withWarnings } from './warnings.js';
import type { RenderOptions } from './types.js';

/**
 * Parse a RackSpec DSL v1 string and return an SVG string.
 *
 * @param spec  RackSpec DSL string (raw or base64url-encoded)
 * @param options  Optional registry overrides, scale factor and warning handler
 * @returns  Complete `<svg>…</svg>` string
 */
export function renderSpec(spec: string, options?: RenderOptions): string {
  return withWarnings(options?.onWarning, () => renderLayout(parse(spec), options));
}

/** Primary entry point: parse a RackSpec DSL string and return SVG. */
export { renderSpec as render };
