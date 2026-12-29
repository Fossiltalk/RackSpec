import type { WarningHandler } from './warnings.js';

// ─── Top-level parsed structure ───────────────────────────────────────────────

export interface RackSpec {
  version: 'rack/v1';
  header: Header;
  leftRows: Row[];
  rightRows?: Row[];
  /** Header fields this version does not know, as "key:value". Kept so that serialize() can write them back. */
  unknownFields?: string[];
  /** Row blocks after the second, as written */
  unknownBlocks?: string[];
}

// ─── Header ───────────────────────────────────────────────────────────────────

export type BranchCode = string; // us-army, us-navy, uk, etc. (SPEC.md §2.1)
export type UniformType = 'service' | 'dress' | 'mess' | 'parade' | 'working' | 'digital';
export type DisplayMode = 'full' | 'top3' | 'fav9' | 'mini' | 'mini-full';
export type RowAlignment = 'c' | 'l' | 'r';
export type RowSpacing = 0 | 1 | 2;
export type TextureCode = 'flat' | 'grille';

export interface Header {
  br: BranchCode;
  ut: UniformType;
  dm: DisplayMode;
  rw: 3 | 4;
  ra: RowAlignment;
  sp: RowSpacing;
  tx: TextureCode;
}

// ─── Row / ribbon token ───────────────────────────────────────────────────────

export type Row = RibbonToken[];

export interface RibbonToken {
  ref: RibbonRef;
  decorations: Decoration[];
  /** Decorations that could not be read, as written */
  unknown?: string[];
}

// ─── Ribbon reference (SPEC.md §4) ──────────────────────────────────────────────────

export type RibbonRef = SlugRef | InlineStripeRef;

export interface SlugRef {
  kind: 'slug';
  id: string;
}

export interface InlineStripeRef {
  kind: 'inline';
  stripes: Stripe[];
}

export interface Stripe {
  /** Hex color: #RRGGBB */
  color: string;
  /** Palette name the color was written as, without the $. Kept even when the name is unknown. */
  palette?: string;
  /** A color in a form this version does not know, as written */
  unknownColor?: string;
  /** Proportional width (1 to 9999) */
  width: number;
}

// ─── Decorations (SPEC.md §5) ─────────────────────────────────────────────────────────

export type Decoration = FlagToken | DeviceToken;

export interface FlagToken {
  kind: 'flag';
  key: 'f';
  value: 'gold' | 'silver' | 'none';
}

export interface DeviceToken {
  kind: 'device';
  typeCode: string;
  material?: 'b' | 's' | 'g' | 'w';
  count?: number;
  param?: string;
  pos?: 'c' | 'l' | 'r';
}

// ─── Registry (SPEC.md §8) ─────────────────────────────────────────────────────────

export interface RegistryStripe {
  color: string; // $palette-name or #RRGGBB
  width: number;
}

/** Stars woven into the ribbon itself, unlike the star devices pinned on it */
export interface RibbonStars {
  color: string; // $palette-name or #RRGGBB
  /** In 64ths of an inch, where the ribbon is 88 wide */
  diameter: number;
  /** Star centers, as fractions of the ribbon's width and height */
  at: [x: number, y: number][];
}

/** What a ribbon looks like, before devices and frame */
export interface RibbonArtwork {
  stripes: RegistryStripe[];
  /** 'vertical' (default) runs left to right, 'horizontal' runs top to bottom */
  orientation?: 'vertical' | 'horizontal';
  stars?: RibbonStars;
}

export interface RegistryEntry extends RibbonArtwork {
  id: string;
  name: string;
  branch: string[];
  authorizedDevices?: string[];
  frame?: 'none' | 'gold' | 'silver';
  /** Set when this code is another name for the ribbon with this ID */
  aliasOf?: string;
}

/** A second code for a ribbon defined elsewhere. Anything it omits comes from that ribbon. */
export type RibbonAlias = Pick<RegistryEntry, 'id' | 'name' | 'branch' | 'authorizedDevices'> & {
  aliasOf: string;
};

/** How ribbons are written in src/data/ribbons */
export type RibbonDefinition = Omit<RegistryEntry, 'aliasOf'> | RibbonAlias;

// ─── Render options ───────────────────────────────────────────────────────────

export interface RenderOptions {
  /** Additional registry entries merged at render time (override built-ins by ID) */
  registry?: RegistryEntry[];
  /** Pixels per inch; default 96 */
  scale?: number;
  /** Receives each problem that does not stop rendering, with its code. Default: console.warn */
  onWarning?: WarningHandler;
}

// ─── Parse errors ─────────────────────────────────────────────────────────────

export type ParseErrorCode =
  | 'TOO_LONG'
  | 'UNKNOWN_VERSION'
  | 'MISSING_BR'
  | 'INVALID_SLUG_CHARS'
  | 'INVALID_STRIPE'
  | 'INVALID_STRIPE_WIDTH'
  | 'INVALID_HEX_COLOR'
  | 'EMPTY_ROW_BLOCK';

export interface ParseError {
  code: ParseErrorCode;
  message: string;
}

export class RackSpecParseError extends Error {
  constructor(
    public readonly code: ParseErrorCode,
    message: string,
  ) {
    super(message);
    this.name = 'RackSpecParseError';
  }
}
