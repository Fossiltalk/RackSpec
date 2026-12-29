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
/** 'tr' puts the top row on the right and centers the others */
export type RowAlignment = 'c' | 'l' | 'r' | 'tr';
export type RowSpacing = 0 | 1 | 2;
export type TextureCode = 'flat' | 'grille';
/** Each ribbon at its own width, or all at the branch's `evenWidth` */
export type RibbonWidths = 'own' | 'even';

export interface Header {
  br: BranchCode;
  ut: UniformType;
  dm: DisplayMode;
  /** 1 to 10 */
  rw: number;
  ra: RowAlignment;
  sp: RowSpacing;
  tx: TextureCode;
  wd: RibbonWidths;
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
  /** Degrees that vertical stripes lean clockwise, between -90 and 90: 45 looks like / */
  angle?: number;
  /** How far one run of the stripes reaches before it repeats, as a fraction of the ribbon's width. Default: once across */
  repeat?: number;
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
  /** Devices that are part of the award, drawn before those that a rack adds */
  devices?: DeviceToken[];
  /** Width in inches, if it is not the usual one of the branch that wears it */
  width?: number;
  /** The collection it comes from. Its width only applies on that collection's racks. */
  collection?: string;
}

// ─── Collections (SPEC.md §9) ─────────────────────────────────────────────────────

/** A country's or organization's ribbons, colors and branches, as written in its file */
export interface Collection {
  format: 'rack-collection/v1';
  /** Short code, such as "uk". Its colors, branches and ribbons start with it. */
  id: string;
  name: string;
  /** Size of a ribbon on this country's racks */
  ribbon?: RibbonSize;
  colors?: Record<string, { hex: string; note?: string }>;
  branches?: Record<string, Branch>;
  /** What all branches have in common. A branch that sets one of these itself has its own instead. */
  everyBranch?: Omit<Branch, 'name'>;
  devices?: Record<string, CollectionDevice>;
  /** Racks to start from, for a program that shows this country */
  samples?: SampleRack[];
  ribbons: CollectionRibbon[];
}

export interface SampleRack {
  name: string;
  /** The rack as text, "rack/v1;…" */
  rack: string;
  note?: string;
}

export interface Branch {
  name: string;
  /** How devices are arranged (SPEC.md §5.3). Default: 'row' */
  deviceStyle?: DeviceStyle;
  /** Where this branch differs from the collection's size */
  ribbon?: RibbonSize;
  rows?: BranchRows;
  /**
   * Ribbon codes from the highest award to the lowest. A list inside it holds awards of equal rank, and
   * "*" stands for all awards that are not listed. Only `arrange` uses it.
   */
  precedence?: (string | string[])[];
  /** Codes of the awards worn on the right breast */
  rightBreast?: string[];
  /** Awards that are not all worn together */
  groups?: AwardGroup[];
}

export interface BranchRows {
  /** Usual number of ribbons in a row, for a program that writes racks. Default: 3 */
  length?: number;
  /** Where a row with fewer ribbons goes when ribbons are put in rows. Default: 'top' */
  short?: 'top' | 'bottom';
  /** How far each main row sits to the viewer's right of the row below it, such as "2 mm" or "-2 mm" */
  shift?: string;
  /** Side, as the viewer sees it, where the full main rows line up before they are shifted. Default: they are centered */
  edge?: 'left' | 'right';
  /**
   * Most ribbons in each of the upper rows, from the top, in a rack that stays clear of the lapel (`ra:tr`).
   * The rows below these have `rw` ribbons. Default: only the usual short row
   */
  lapel?: number[];
}

/** Awards of which only some are worn together, such as the grades of an order */
export interface AwardGroup {
  name: string;
  /** Ribbon codes from the highest to the lowest */
  awards: string[];
  /** How many different ones are worn, counted from the highest. Default: 1 */
  most?: number;
}

/** Lengths such as "32 mm" or "1 3/8 in". The defaults are the US ones. */
export interface RibbonSize {
  width?: string;
  height?: string;
  /** Between ribbons in a row */
  gap?: string;
  /** The one width that a rack can use for every ribbon, with `wd:even`. Default: the branch has none */
  evenWidth?: string;
}

/** A device that a collection adds (SPEC.md §9.2) */
export type DeviceStack = 'above' | 'below' | 'behind' | 'front';

export interface CollectionDevice {
  name: string;
  height: string;
  /** Width and height of the area that the paths are drawn in */
  box: [width: number, height: number];
  /** SVG paths, from back to front. One without a fill takes the material's color. */
  layers: { path: string; fill?: string }[];
  /** Material letters it comes in. The first is the default. */
  materials?: Material[];
  /** Whether a count draws that many */
  count?: boolean;
  /**
   * Where it goes on a ribbon that has another device: on top of that one in a column, or below it, or centered
   * behind it or in front of it. Default: beside it
   */
  stack?: DeviceStack;
  source?: string;
  note?: string;
}

export type Material = 'b' | 's' | 'g' | 'w';

/** 'row' is one centered row, as in the US Army. 'centered' puts the senior device in the center, as in the US Navy. */
export type DeviceStyle = 'row' | 'centered';

export interface CollectionRibbon extends Omit<RegistryEntry, 'stripes' | 'aliasOf' | 'width' | 'repeat' | 'collection' | 'devices'> {
  /** As in a rack: "[$white=1_#003DA5=2]". Required unless this is an alias. */
  stripes?: string;
  /** How far one run of the stripes reaches before it repeats, such as "8 mm" */
  repeat?: string;
  /** This ribbon's width, if it is not the collection's usual one */
  width?: string;
  /** Devices that are part of the award, as in a rack: "ros" or "ex-crowns2.vd" */
  devices?: string;
  /** Another ribbon in this collection that this is a second code for */
  aliasOf?: string;
  /** Where the design comes from */
  source?: string;
  note?: string;
}

// ─── Render options ───────────────────────────────────────────────────────────

export interface RenderOptions {
  /** Collections to use besides the built-in US one */
  collections?: Collection[];
  /** Additional registry entries merged at render time (override built-ins by ID) */
  registry?: RegistryEntry[];
  /**
   * Put the rack in its branch's current order of precedence before it is drawn (see `arrange`). Default: false,
   * which draws it as written.
   */
  arrange?: boolean;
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
