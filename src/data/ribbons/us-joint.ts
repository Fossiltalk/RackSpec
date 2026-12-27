/**
 * Joint / interservice medals and campaign medals worn by all or multiple US branches.
 * Stripe widths are in 64ths of an inch and total 88 (1-3/8"). Each ribbon names its source:
 * 32 CFR 578 (Army decorations, medals and ribbons) or a MIL-DTL-11589 ribbon sheet.
 * Entries that say "estimated" have no official widths behind them yet.
 */
import type { RibbonDefinition } from '../../types.js';

/**
 * Center of the Gallantry Cross ribbon: 5/8" of golden yellow with eight pairs of fine red
 * strands. MIL-DTL-11589/173 counts it in threads, 194 to the 5/8".
 */
const GALLANTRY_CENTER = [12, 2, 5, 2, ...Array.from({ length: 7 }, () => [14, 2, 5, 2]).flat(), 12]
  .map((threads, i) => ({
    color: i % 2 === 0 ? '$golden-yellow' : '$old-glory-red',
    width: (threads * 40) / 194,
  }));

const ALL_US = ['us-army', 'us-navy', 'us-usmc', 'us-af', 'us-ssf', 'us-uscg'];

export const US_JOINT_RIBBONS: RibbonDefinition[] = [

  // ─── DEFENSE-WIDE DECORATIONS ─────────────────────────────────────────────

  {
    id: 'defense-distinguished-service',
    name: 'Defense Distinguished Service Medal',
    branch: ALL_US,
    // Source: MIL-DTL-11589/182
    stripes: [
      { color: '$bluebird',       width: 24 },
      { color: '$golden-yellow',  width: 16 },
      { color: '$scarlet',        width:  8 },
      { color: '$golden-yellow',  width: 16 },
      { color: '$bluebird',       width: 24 },
    ],
    authorizedDevices: ['olc', 'st'],
    frame: 'none',
  },

  {
    id: 'defense-superior-service',
    name: 'Defense Superior Service Medal',
    branch: ALL_US,
    // Source: MIL-DTL-11589/220
    stripes: [
      { color: '$golden-yellow',  width: 12 },
      { color: '$bluebird',       width: 16 },
      { color: '$white',          width: 12 },
      { color: '$scarlet',        width:  8 },
      { color: '$white',          width: 12 },
      { color: '$bluebird',       width: 16 },
      { color: '$golden-yellow',  width: 12 },
    ],
    authorizedDevices: ['olc', 'st'],
    frame: 'none',
  },

  {
    id: 'defense-meritorious-service',
    name: 'Defense Meritorious Service Medal',
    branch: ALL_US,
    // Source: MIL-DTL-11589/234
    stripes: [
      { color: '$white', width: 4 },
      { color: '$crimson', width: 16 },
      { color: '$white', width: 14 },
      { color: '$bluebird', width: 4 },
      { color: '$white', width: 4 },
      { color: '$bluebird', width: 4 },
      { color: '$white', width: 4 },
      { color: '$bluebird', width: 4 },
      { color: '$white', width: 14 },
      { color: '$crimson', width: 16 },
      { color: '$white', width: 4 },
    ],
    authorizedDevices: ['olc', 'st'],
    frame: 'none',
  },

  {
    id: 'joint-commendation',
    name: 'Joint Service Commendation Medal',
    branch: ALL_US,
    // Source: MIL-DTL-11589/77
    stripes: [
      { color: '$bluebird', width: 16 },
      { color: '$white', width: 8 },
      { color: '$myrtle-green', width: 6 },
      { color: '$white', width: 8 },
      { color: '$myrtle-green', width: 12 },
      { color: '$white', width: 8 },
      { color: '$myrtle-green', width: 6 },
      { color: '$white', width: 8 },
      { color: '$bluebird', width: 16 },
    ],
    authorizedDevices: ['olc', 'st', 'vd'],
    frame: 'none',
  },

  {
    id: 'joint-achievement',
    name: 'Joint Service Achievement Medal',
    branch: ALL_US,
    // Source: MIL-DTL-11589/293
    stripes: [
      { color: '$old-glory-blue', width: 8 },
      { color: '$white', width: 4 },
      { color: '$green', width: 8 },
      { color: '$white', width: 4 },
      { color: '$bluebird', width: 18 },
      { color: '$old-glory-red', width: 4 },
      { color: '$bluebird', width: 18 },
      { color: '$white', width: 4 },
      { color: '$green', width: 8 },
      { color: '$white', width: 4 },
      { color: '$old-glory-blue', width: 8 },
    ],
    authorizedDevices: ['olc', 'st'],
    frame: 'none',
  },

  {
    id: 'joint-meritorious-unit',
    name: 'Joint Meritorious Unit Award',
    branch: ALL_US,
    // Source: MIL-DTL-11589/289
    stripes: [
      { color: '$bluebird',      width: 12 },
      { color: '$golden-yellow', width:  8 },
      { color: '$bluebird',      width: 12 },
      { color: '$white',         width:  8 },
      { color: '$crimson',       width:  8 },
      { color: '$white',         width:  8 },
      { color: '$bluebird',      width: 12 },
      { color: '$golden-yellow', width:  8 },
      { color: '$bluebird',      width: 12 },
    ],
    authorizedDevices: ['olc', 'st'],
    frame: 'gold',
  },

  // ─── SHARED PERSONAL DECORATIONS ─────────────────────────────────────────

  {
    id: 'purple-heart',
    name: 'Purple Heart',
    branch: ALL_US,
    // Source: MIL-DTL-11589/126, 32 CFR 578.17
    stripes: [
      { color: '$white',                width: 8 },
      { color: '$purple-heart-purple',  width: 72 },
      { color: '$white',                width: 8 },
    ],
    authorizedDevices: ['olc', 'st'],
    frame: 'none',
  },

  {
    id: 'silver-star',
    name: 'Silver Star',
    branch: ALL_US,
    // Source: MIL-DTL-11589/136, 32 CFR 578.12
    stripes: [
      { color: '$ultramarine-blue', width: 6 },
      { color: '$white', width: 3 },
      { color: '$ultramarine-blue', width: 14 },
      { color: '$white', width: 14 },
      { color: '$old-glory-red', width: 14 },
      { color: '$white', width: 14 },
      { color: '$ultramarine-blue', width: 14 },
      { color: '$white', width: 3 },
      { color: '$ultramarine-blue', width: 6 },
    ],
    authorizedDevices: ['olc', 'st'],
    frame: 'none',
  },

  {
    id: 'legion-of-merit',
    name: 'Legion of Merit',
    branch: ALL_US,
    // Source: MIL-DTL-11589/80
    stripes: [
      { color: '$white', width: 4 },
      { color: '$crimson', width: 80 },
      { color: '$white', width: 4 },
    ],
    authorizedDevices: ['olc', 'st'],
    frame: 'none',
  },

  {
    id: 'distinguished-flying-cross',
    name: 'Distinguished Flying Cross',
    branch: ALL_US,
    // Source: MIL-DTL-11589/47, 32 CFR 578.14
    stripes: [
      { color: '$ultramarine-blue', width: 7 },
      { color: '$white', width: 9 },
      { color: '$ultramarine-blue', width: 22 },
      { color: '$white', width: 3 },
      { color: '$old-glory-red', width: 6 },
      { color: '$white', width: 3 },
      { color: '$ultramarine-blue', width: 22 },
      { color: '$white', width: 9 },
      { color: '$ultramarine-blue', width: 7 },
    ],
    authorizedDevices: ['olc', 'st', 'vd', 'cd'],
    frame: 'none',
  },

  {
    id: 'bronze-star',
    name: 'Bronze Star Medal',
    branch: ALL_US,
    // Source: MIL-DTL-11589/18, 32 CFR 578.16
    stripes: [
      { color: '$white', width: 2 },
      { color: '$scarlet', width: 36 },
      { color: '$white', width: 2 },
      { color: '$ultramarine-blue', width: 8 },
      { color: '$white', width: 2 },
      { color: '$scarlet', width: 36 },
      { color: '$white', width: 2 },
    ],
    authorizedDevices: ['olc', 'st', 'vd'],
    frame: 'none',
  },

  {
    id: 'meritorious-service',
    name: 'Meritorious Service Medal',
    branch: ALL_US,
    // Source: MIL-DTL-11589/172, 32 CFR 578.18
    stripes: [
      { color: '$crimson', width: 8 },
      { color: '$white', width: 16 },
      { color: '$crimson', width: 40 },
      { color: '$white', width: 16 },
      { color: '$crimson', width: 8 },
    ],
    authorizedDevices: ['olc', 'st'],
    frame: 'none',
  },

  {
    id: 'air-medal',
    name: 'Air Medal',
    branch: ALL_US,
    // Source: MIL-DTL-11589/7, 32 CFR 578.19
    stripes: [
      { color: '$ultramarine-blue', width:  8 },
      { color: '$golden-orange',    width: 16 },
      { color: '$ultramarine-blue', width: 40 },
      { color: '$golden-orange',    width: 16 },
      { color: '$ultramarine-blue', width:  8 },
    ],
    authorizedDevices: ['olc', 'st', 'num'],
    frame: 'none',
  },

  {
    id: 'humanitarian-service',
    name: 'Humanitarian Service Medal',
    branch: ALL_US,
    // Source: 32 CFR 578.35
    stripes: [
      { color: '$imperial-purple', width: 12 },
      { color: '$white', width: 4 },
      { color: '$bluebird', width: 20 },
      { color: '$flag-blue', width: 16 },
      { color: '$bluebird', width: 20 },
      { color: '$white', width: 4 },
      { color: '$imperial-purple', width: 12 },
    ],
    authorizedDevices: ['stc'],
    frame: 'none',
  },

  {
    id: 'pow-medal',
    name: 'Prisoner of War Medal',
    branch: ALL_US,
    // Source: MIL-DTL-11589/319
    stripes: [
      { color: '$old-glory-red', width: 4 },
      { color: '$white', width: 6 },
      { color: '$old-glory-blue', width: 4 },
      { color: '$white', width: 8 },
      { color: '$black', width: 44 },
      { color: '$white', width: 8 },
      { color: '$old-glory-blue', width: 4 },
      { color: '$white', width: 6 },
      { color: '$old-glory-red', width: 4 },
    ],
    authorizedDevices: [],
    frame: 'none',
  },

  {
    id: 'mfo-medal',
    name: 'Multinational Force and Observers Medal',
    branch: ALL_US,
    // Order from the New Zealand Defence Force: orange edges, narrow green, white center. Widths are estimated.
    stripes: [
      { color: '$persian-orange', width: 6 },
      { color: '$jungle-green', width: 2 },
      { color: '$white', width: 6 },
      { color: '$jungle-green', width: 2 },
      { color: '$persian-orange', width: 6 },
    ],
    authorizedDevices: ['num'],
    frame: 'none',
  },

  {
    id: 'armed-forces-service',
    name: 'Armed Forces Service Medal',
    branch: ALL_US,
    // Source: 32 CFR 578.34
    stripes: [
      { color: '$goldenlight', width: 4 },
      { color: '$jungle-green', width: 8 },
      { color: '$green', width: 8 },
      { color: '$mosstone-green', width: 8 },
      { color: '$goldenlight', width: 8 },
      { color: '$bluebird', width: 16 },
      { color: '$goldenlight', width: 8 },
      { color: '$mosstone-green', width: 8 },
      { color: '$green', width: 8 },
      { color: '$jungle-green', width: 8 },
      { color: '$goldenlight', width: 4 },
    ],
    authorizedDevices: ['stc'],
    frame: 'none',
  },

  {
    id: 'armed-forces-reserve',
    name: 'Armed Forces Reserve Medal',
    branch: ALL_US,
    // Source: MIL-DTL-11589/13
    stripes: [
      { color: '$bluebird', width: 4 },
      { color: '$chamois',  width: 2 },
      { color: '$bluebird', width: 4 },
      { color: '$chamois',  width: 2 },
      { color: '$bluebird', width: 4 },
      { color: '$chamois',  width: 24 },
      { color: '$bluebird', width: 8 },
      { color: '$chamois',  width: 24 },
      { color: '$bluebird', width: 4 },
      { color: '$chamois',  width: 2 },
      { color: '$bluebird', width: 4 },
      { color: '$chamois',  width: 2 },
      { color: '$bluebird', width: 4 },
    ],
    authorizedDevices: ['hg', 'md', 'num'],
    frame: 'none',
  },

  // ─── CAMPAIGN / SERVICE MEDALS (all branches) ─────────────────────────────

  {
    id: 'national-defense-service',
    name: 'National Defense Service Medal',
    branch: ALL_US,
    // Source: 32 CFR 578.23
    stripes: [
      { color: '$scarlet', width: 28 },
      { color: '$white', width: 2 },
      { color: '$old-glory-blue', width: 2 },
      { color: '$white', width: 2 },
      { color: '$scarlet', width: 2 },
      { color: '$golden-yellow', width: 16 },
      { color: '$scarlet', width: 2 },
      { color: '$white', width: 2 },
      { color: '$old-glory-blue', width: 2 },
      { color: '$white', width: 2 },
      { color: '$scarlet', width: 28 },
    ],
    authorizedDevices: ['stc'],
    frame: 'none',
  },

  {
    id: 'armed-forces-expeditionary',
    name: 'Armed Forces Expeditionary Medal',
    branch: ALL_US,
    // Source: 32 CFR 578.25
    stripes: [
      { color: '$green', width: 6 },
      { color: '$golden-yellow', width: 6 },
      { color: '$spice-brown', width: 6 },
      { color: '$black', width: 6 },
      { color: '$bluebird', width: 14 },
      { color: '$ultramarine-blue', width: 4 },
      { color: '$white', width: 4 },
      { color: '$scarlet', width: 4 },
      { color: '$bluebird', width: 14 },
      { color: '$black', width: 6 },
      { color: '$spice-brown', width: 6 },
      { color: '$golden-yellow', width: 6 },
      { color: '$green', width: 6 },
    ],
    authorizedDevices: ['stc', 'arr'],
    frame: 'none',
  },

  {
    id: 'gwot-expeditionary',
    name: 'Global War on Terrorism Expeditionary Medal',
    branch: ALL_US,
    // Source: officialmilitaryribbons.com (a retailer; the official sheet could not be read)
    stripes: [
      { color: '$bluebird',        width: 10 },
      { color: '$old-glory-blue',  width:  6 },
      { color: '$white',           width:  4 },
      { color: '$old-glory-blue',  width:  6 },
      { color: '$bluebird',        width:  4 },
      { color: '$golden-yellow',   width:  4 },
      { color: '$bluebird',        width:  4 },
      { color: '$scarlet',         width: 12 },
      { color: '$bluebird',        width:  4 },
      { color: '$golden-yellow',   width:  4 },
      { color: '$bluebird',        width:  4 },
      { color: '$old-glory-blue',  width:  6 },
      { color: '$white',           width:  4 },
      { color: '$old-glory-blue',  width:  6 },
      { color: '$bluebird',        width: 10 },
    ],
    authorizedDevices: ['stc'],
    frame: 'none',
  },

  {
    id: 'gwot-service',
    name: 'Global War on Terrorism Service Medal',
    branch: ALL_US,
    // Source: officialmilitaryribbons.com (a retailer; the official sheet could not be read)
    stripes: [
      { color: '$old-glory-blue',  width: 10 },
      { color: '$golden-yellow',   width:  8 },
      { color: '$scarlet',         width:  8 },
      { color: '$old-glory-blue',  width:  4 },
      { color: '$white',           width:  4 },
      { color: '$old-glory-blue',  width: 20 },
      { color: '$white',           width:  4 },
      { color: '$old-glory-blue',  width:  4 },
      { color: '$scarlet',         width:  8 },
      { color: '$golden-yellow',   width:  8 },
      { color: '$old-glory-blue',  width: 10 },
    ],
    authorizedDevices: ['stc'],
    frame: 'none',
  },

  {
    id: 'iraq-campaign',
    name: 'Iraq Campaign Medal',
    branch: ALL_US,
    // Source: 32 CFR 578.30
    stripes: [
      { color: '$scarlet',         width: 10 },
      { color: '$white',           width:  4 },
      { color: '$green',    width:  2 },
      { color: '$white',           width:  4 },
      { color: '$black',           width: 10 },
      { color: '$chamois',         width: 28 },
      { color: '$black',           width: 10 },
      { color: '$white',           width:  4 },
      { color: '$green',    width:  2 },
      { color: '$white',           width:  4 },
      { color: '$scarlet',         width: 10 },
    ],
    authorizedDevices: ['stc'],
    frame: 'none',
  },

  {
    id: 'afghanistan-campaign',
    name: 'Afghanistan Campaign Medal',
    branch: ALL_US,
    // Source: 32 CFR 578.29
    stripes: [
      { color: '$emerald', width: 5 },
      { color: '$scarlet', width: 12 },
      { color: '$black', width: 8 },
      { color: '$white', width: 14 },
      { color: '$scarlet', width: 2 },
      { color: '$white', width: 2 },
      { color: '$old-glory-blue', width: 2 },
      { color: '$white', width: 2 },
      { color: '$scarlet', width: 2 },
      { color: '$white', width: 14 },
      { color: '$black', width: 8 },
      { color: '$scarlet', width: 12 },
      { color: '$emerald', width: 5 },
    ],
    authorizedDevices: ['stc'],
    frame: 'none',
  },

  {
    id: 'inherent-resolve-campaign',
    name: 'Inherent Resolve Campaign Medal',
    branch: ALL_US,
    // Colors from the 2016 Secretary of Defense approval memo. Widths are estimated.
    stripes: [
      { color: '$old-glory-blue', width: 10 },
      { color: '$teal-blue', width: 8 },
      { color: '$chamois', width: 12 },
      { color: '$persian-orange', width: 28 },
      { color: '$chamois', width: 12 },
      { color: '$teal-blue', width: 8 },
      { color: '$old-glory-blue', width: 10 },
    ],
    authorizedDevices: ['stc'],
    frame: 'none',
  },

  {
    id: 'korean-service',
    name: 'Korean Service Medal',
    branch: ALL_US,
    // Source: 32 CFR 578.44
    stripes: [
      { color: '$white',    width:  2 },
      { color: '$bluebird', width: 38 },
      { color: '$white',    width:  8 },
      { color: '$bluebird', width: 38 },
      { color: '$white',    width:  2 },
    ],
    authorizedDevices: ['stc'],
    frame: 'none',
  },

  {
    id: 'korea-defense-service',
    name: 'Korea Defense Service Medal',
    branch: ALL_US,
    // Widths from Wikipedia. Which thin stripe is nearer the center is estimated.
    stripes: [
      { color: '$myrtle-green', width: 16 },
      { color: '$white', width: 4 },
      { color: '$myrtle-green', width: 6 },
      { color: '$golden-yellow', width: 4 },
      { color: '$myrtle-green', width: 6 },
      { color: '$ultramarine-blue', width: 16 },
      { color: '$myrtle-green', width: 6 },
      { color: '$golden-yellow', width: 4 },
      { color: '$myrtle-green', width: 6 },
      { color: '$white', width: 4 },
      { color: '$myrtle-green', width: 16 },
    ],
    authorizedDevices: ['stc'],
    frame: 'none',
  },

  {
    id: 'vietnam-service',
    name: 'Vietnam Service Medal',
    branch: ALL_US,
    // Source: 32 CFR 578.26
    stripes: [
      { color: '$primitive-green', width:  8 },
      { color: '$air-force-yellow', width: 20 },
      { color: '$old-glory-red',   width:  4 },
      { color: '$air-force-yellow', width: 10 },
      { color: '$old-glory-red',   width:  4 },
      { color: '$air-force-yellow', width: 10 },
      { color: '$old-glory-red',   width:  4 },
      { color: '$air-force-yellow', width: 20 },
      { color: '$primitive-green', width:  8 },
    ],
    authorizedDevices: ['stc'],
    frame: 'none',
  },

  {
    id: 'rvn-cross-gallantry',
    name: 'Republic of Vietnam Gallantry Cross',
    branch: ALL_US,
    // Source: MIL-DTL-11589/173
    stripes: [
      { color: '$old-glory-red', width: 24 },
      ...GALLANTRY_CENTER,
      { color: '$old-glory-red', width: 24 },
    ],
    authorizedDevices: ['st'],
    frame: 'none',
  },

  {
    id: 'rvn-campaign',
    name: 'Republic of Vietnam Campaign Medal',
    branch: ALL_US,
    // Source: MIL-DTL-11589/158
    stripes: [
      { color: '$gherkin-green', width: 4 },
      { color: '$white', width: 12 },
      { color: '$gherkin-green', width: 20 },
      { color: '$white', width: 16 },
      { color: '$gherkin-green', width: 20 },
      { color: '$white', width: 12 },
      { color: '$gherkin-green', width: 4 },
    ],
    authorizedDevices: ['clsp'],
    frame: 'none',
  },

  {
    id: 'american-campaign',
    name: 'American Campaign Medal',
    branch: ALL_US,
    // Source: 32 CFR 578 (2007)
    stripes: [
      { color: '$oriental-blue', width: 12 },
      { color: '$white', width: 4 },
      { color: '$black', width: 4 },
      { color: '$scarlet', width: 4 },
      { color: '$white', width: 4 },
      { color: '$oriental-blue', width: 12 },
      { color: '$old-glory-blue', width: 8 / 3 },
      { color: '$white', width: 8 / 3 },
      { color: '$scarlet', width: 8 / 3 },
      { color: '$oriental-blue', width: 12 },
      { color: '$white', width: 4 },
      { color: '$scarlet', width: 4 },
      { color: '$black', width: 4 },
      { color: '$white', width: 4 },
      { color: '$oriental-blue', width: 12 },
    ],
    authorizedDevices: ['stc'],
    frame: 'none',
  },

  {
    id: 'eame-campaign',
    name: 'European-African-Middle Eastern Campaign Medal',
    branch: ALL_US,
    // Source: MIL-DTL-11589/57
    stripes: [
      { color: '$earth-brown', width: 12 },
      { color: '$irish-green', width: 4 },
      { color: '$white', width: 4 },
      { color: '$scarlet', width: 4 },
      { color: '$irish-green', width: 16 },
      { color: '$old-glory-blue', width: 8 / 3 },
      { color: '$white', width: 8 / 3 },
      { color: '$scarlet', width: 8 / 3 },
      { color: '$irish-green', width: 16 },
      { color: '$white', width: 4 },
      { color: '$black', width: 4 },
      { color: '$white', width: 4 },
      { color: '$earth-brown', width: 12 },
    ],
    authorizedDevices: ['stc'],
    frame: 'none',
  },

  {
    id: 'asiatic-pacific-campaign',
    name: 'Asiatic-Pacific Campaign Medal',
    branch: ALL_US,
    // Source: MIL-DTL-11589/17
    stripes: [
      { color: '$yellow', width: 12 },
      { color: '$white', width: 4 },
      { color: '$scarlet', width: 4 },
      { color: '$white', width: 4 },
      { color: '$yellow', width: 16 },
      { color: '$old-glory-blue', width: 8 / 3 },
      { color: '$white', width: 8 / 3 },
      { color: '$scarlet', width: 8 / 3 },
      { color: '$yellow', width: 16 },
      { color: '$white', width: 4 },
      { color: '$scarlet', width: 4 },
      { color: '$white', width: 4 },
      { color: '$yellow', width: 12 },
    ],
    authorizedDevices: ['stc'],
    frame: 'none',
  },

  {
    id: 'wwii-victory',
    name: 'World War II Victory Medal',
    branch: ALL_US,
    // 32 CFR 578, MIL-DTL-11589/149. The woven rainbows are simplified to 11 bands each.
    stripes: [
      { color: '$imperial-purple', width: 2 },
      { color: '$old-glory-blue', width: 3 },
      { color: '$myrtle-green', width: 2 },
      { color: '$golden-yellow', width: 2 },
      { color: '$orange', width: 3 / 2 },
      { color: '$scarlet', width: 3 },
      { color: '$orange', width: 3 / 2 },
      { color: '$golden-yellow', width: 2 },
      { color: '$myrtle-green', width: 2 },
      { color: '$old-glory-blue', width: 3 },
      { color: '$imperial-purple', width: 2 },
      { color: '$white', width: 2 },
      { color: '$old-glory-red', width: 36 },
      { color: '$white', width: 2 },
      { color: '$imperial-purple', width: 2 },
      { color: '$old-glory-blue', width: 3 },
      { color: '$myrtle-green', width: 2 },
      { color: '$golden-yellow', width: 2 },
      { color: '$orange', width: 3 / 2 },
      { color: '$scarlet', width: 3 },
      { color: '$orange', width: 3 / 2 },
      { color: '$golden-yellow', width: 2 },
      { color: '$myrtle-green', width: 2 },
      { color: '$old-glory-blue', width: 3 },
      { color: '$imperial-purple', width: 2 },
    ],
    authorizedDevices: [],
    frame: 'none',
  },

  {
    id: 'southwest-asia-service',
    name: 'Southwest Asia Service Medal',
    branch: ALL_US,
    // Source: 32 CFR 578 (2007)
    stripes: [
      { color: '$black',          width:  4 },
      { color: '$chamois',        width:  8 },
      { color: '$old-glory-blue', width:  4 },
      { color: '$white',          width:  4 },
      { color: '$old-glory-red',  width:  4 },
      { color: '$chamois',        width: 12 },
      { color: '$myrtle-green',   width:  6 },
      { color: '$black',          width:  4 },
      { color: '$myrtle-green',   width:  6 },
      { color: '$chamois',        width: 12 },
      { color: '$old-glory-red',  width:  4 },
      { color: '$white',          width:  4 },
      { color: '$old-glory-blue', width:  4 },
      { color: '$chamois',        width:  8 },
      { color: '$black',          width:  4 },
    ],
    authorizedDevices: ['stc'],
    frame: 'none',
  },

  {
    id: 'nato-medal',
    name: 'NATO Medal',
    branch: [...ALL_US, 'nato'],
    // Source: 32 CFR 578 (2007)
    stripes: [
      { color: '$yale-blue', width: 10 },
      { color: '$white', width: 8 },
      { color: '$yale-blue', width: 52 },
      { color: '$white', width: 8 },
      { color: '$yale-blue', width: 10 },
    ],
    authorizedDevices: ['clsp'],
    frame: 'none',
  },

  {
    id: 'un-medal',
    name: 'United Nations Medal',
    branch: [...ALL_US, 'un'],
    // Placeholder: each UN mission has its own ribbon, so there is no single design
    stripes: [
      { color: '$bluebird', width: 2 },
      { color: '$white',    width: 1 },
      { color: '$bluebird', width: 12 },
      { color: '$white',    width: 1 },
      { color: '$bluebird', width: 2 },
    ],
    authorizedDevices: ['clsp'],
    frame: 'none',
  },
];
