/**
 * US Army ribbon registry.
 * Stripe widths are in 64ths of an inch and total 88 (1-3/8"). Each ribbon names its source:
 * 32 CFR 578 (Army decorations, medals and ribbons) or a MIL-DTL-11589 ribbon sheet.
 */
import type { RibbonDefinition } from '../../types.js';
import { MOH_STARS } from './moh-stars.js';

export const ARMY_RIBBONS: RibbonDefinition[] = [

  // ─── PERSONAL DECORATIONS ─────────────────────────────────────────────────

  {
    id: 'army-moh',
    name: 'Medal of Honor (Army)',
    branch: ['us-army'],
    // Source: MIL-DTL-11589/83
    stripes: [
      { color: '$bluebird', width: 88 },
    ],
    stars: MOH_STARS,
    authorizedDevices: [],
    frame: 'none',
  },

  {
    id: 'army-dsc',
    name: 'Distinguished Service Cross',
    branch: ['us-army'],
    // Source: MIL-DTL-11589/50, 32 CFR 578.10
    stripes: [
      { color: '$old-glory-red', width: 8 },
      { color: '$white', width: 4 },
      { color: '$imperial-blue', width: 64 },
      { color: '$white', width: 4 },
      { color: '$old-glory-red', width: 8 },
    ],
    authorizedDevices: ['olc'],
    frame: 'none',
  },

  {
    id: 'army-dsm',
    name: 'Distinguished Service Medal',
    branch: ['us-army'],
    // Source: MIL-DTL-11589/52
    stripes: [
      { color: '$scarlet',          width: 20 },
      { color: '$ultramarine-blue', width:  4 },
      { color: '$white',            width: 40 },
      { color: '$ultramarine-blue', width:  4 },
      { color: '$scarlet',          width: 20 },
    ],
    authorizedDevices: ['olc'],
    frame: 'none',
  },

  {
    id: 'army-ss',
    name: 'Silver Star (Army)',
    branch: ['us-army'],
    aliasOf: 'silver-star',
    authorizedDevices: ['olc', 'vd'],
  },

  {
    id: 'army-lom',
    name: 'Legion of Merit (Army)',
    branch: ['us-army'],
    aliasOf: 'legion-of-merit',
    authorizedDevices: ['olc'],
  },

  {
    id: 'army-dfc',
    name: 'Distinguished Flying Cross (Army)',
    branch: ['us-army'],
    aliasOf: 'distinguished-flying-cross',
    authorizedDevices: ['olc', 'vd'],
  },

  {
    id: 'army-sm',
    name: "Soldier's Medal",
    branch: ['us-army'],
    // Source: MIL-DTL-11589/137
    stripes: [
      { color: '$ultramarine-blue', width: 24 },
      { color: '$white', width: 40 / 13 },
      { color: '$old-glory-red', width: 40 / 13 },
      { color: '$white', width: 40 / 13 },
      { color: '$old-glory-red', width: 40 / 13 },
      { color: '$white', width: 40 / 13 },
      { color: '$old-glory-red', width: 40 / 13 },
      { color: '$white', width: 40 / 13 },
      { color: '$old-glory-red', width: 40 / 13 },
      { color: '$white', width: 40 / 13 },
      { color: '$old-glory-red', width: 40 / 13 },
      { color: '$white', width: 40 / 13 },
      { color: '$old-glory-red', width: 40 / 13 },
      { color: '$white', width: 40 / 13 },
      { color: '$ultramarine-blue', width: 24 },
    ],
    authorizedDevices: ['olc'],
    frame: 'none',
  },

  {
    id: 'army-bsm',
    name: 'Bronze Star Medal (Army)',
    branch: ['us-army'],
    aliasOf: 'bronze-star',
    authorizedDevices: ['olc', 'vd'],
  },

  {
    id: 'army-ph',
    name: 'Purple Heart',
    branch: ['us-army'],
    aliasOf: 'purple-heart',
    authorizedDevices: ['olc'],
  },

  {
    id: 'army-msm',
    name: 'Meritorious Service Medal (Army)',
    branch: ['us-army'],
    aliasOf: 'meritorious-service',
    authorizedDevices: ['olc'],
  },

  {
    id: 'army-am',
    name: 'Air Medal (Army)',
    branch: ['us-army'],
    aliasOf: 'air-medal',
    authorizedDevices: ['olc', 'num'],
  },

  {
    id: 'army-arcom',
    name: 'Army Commendation Medal',
    branch: ['us-army'],
    // Source: MIL-DTL-11589/37, 32 CFR 578.20
    stripes: [
      { color: '$white', width: 6 },
      { color: '$myrtle-green', width: 25 },
      { color: '$white', width: 2 },
      { color: '$myrtle-green', width: 4 },
      { color: '$white', width: 2 },
      { color: '$myrtle-green', width: 4 },
      { color: '$white', width: 2 },
      { color: '$myrtle-green', width: 4 },
      { color: '$white', width: 2 },
      { color: '$myrtle-green', width: 4 },
      { color: '$white', width: 2 },
      { color: '$myrtle-green', width: 25 },
      { color: '$white', width: 6 },
    ],
    authorizedDevices: ['olc', 'vd'],
    frame: 'none',
  },

  {
    id: 'army-arcam',
    name: 'Army Reserve Components Achievement Medal',
    branch: ['us-army'],
    // Source: 32 CFR 578.38
    stripes: [
      { color: '$old-gold', width: 20 },
      { color: '$ultramarine-blue', width: 8 },
      { color: '$white', width: 4 },
      { color: '$scarlet', width: 24 },
      { color: '$white', width: 4 },
      { color: '$ultramarine-blue', width: 8 },
      { color: '$old-gold', width: 20 },
    ],
    authorizedDevices: ['olc'],
    frame: 'none',
  },

  {
    id: 'army-aam',
    name: 'Army Achievement Medal',
    branch: ['us-army'],
    // Source: 32 CFR 578.21
    stripes: [
      { color: '$green', width: 8 },
      { color: '$white', width: 4 },
      { color: '$green', width: 8 },
      { color: '$white', width: 4 },
      { color: '$ultramarine-blue', width: 18 },
      { color: '$white', width: 4 },
      { color: '$ultramarine-blue', width: 18 },
      { color: '$white', width: 4 },
      { color: '$green', width: 8 },
      { color: '$white', width: 4 },
      { color: '$green', width: 8 },
    ],
    authorizedDevices: ['olc'],
    frame: 'none',
  },

  // ─── CONDUCT & SERVICE RIBBONS ───────────────────────────────────────────

  {
    id: 'army-gcm',
    name: 'Army Good Conduct Medal',
    branch: ['us-army'],
    // Source: 32 CFR 578.37
    stripes: [
      { color: '$soldier-red', width: 4 },
      { color: '$white', width: 4 },
      { color: '$soldier-red', width: 4 },
      { color: '$white', width: 4 },
      { color: '$soldier-red', width: 4 },
      { color: '$white', width: 4 },
      { color: '$soldier-red', width: 40 },
      { color: '$white', width: 4 },
      { color: '$soldier-red', width: 4 },
      { color: '$white', width: 4 },
      { color: '$soldier-red', width: 4 },
      { color: '$white', width: 4 },
      { color: '$soldier-red', width: 4 },
    ],
    authorizedDevices: ['knt'],
    frame: 'none',
  },

  {
    id: 'army-ncopdr',
    name: 'NCO Professional Development Ribbon',
    branch: ['us-army'],
    // Source: 32 CFR 578.42
    stripes: [
      { color: '$green', width: 12 },
      { color: '$yellow', width: 8 },
      { color: '$green', width: 12 },
      { color: '$yellow', width: 4 },
      { color: '$flag-blue', width: 16 },
      { color: '$yellow', width: 4 },
      { color: '$green', width: 12 },
      { color: '$yellow', width: 8 },
      { color: '$green', width: 12 },
    ],
    authorizedDevices: ['num'],
    frame: 'none',
  },

  {
    id: 'army-asr',
    name: 'Army Service Ribbon',
    branch: ['us-army'],
    // Source: MIL-DTL-11589/281, 32 CFR 578
    stripes: [
      { color: '$scarlet', width: 14 },
      { color: '$orange', width: 10 },
      { color: '$golden-yellow', width: 6 },
      { color: '$emerald', width: 8 },
      { color: '$ultramarine-blue', width: 12 },
      { color: '$emerald', width: 8 },
      { color: '$golden-yellow', width: 6 },
      { color: '$orange', width: 10 },
      { color: '$scarlet', width: 14 },
    ],
    authorizedDevices: [],
    frame: 'none',
  },

  {
    id: 'army-osr',
    name: 'Overseas Service Ribbon',
    branch: ['us-army'],
    // Source: 32 CFR 578.40
    stripes: [
      { color: '$flag-blue', width: 12 },
      { color: '$grotto-blue', width: 20 },
      { color: '$golden-yellow', width: 4 },
      { color: '$brick-red', width: 16 },
      { color: '$golden-yellow', width: 4 },
      { color: '$grotto-blue', width: 20 },
      { color: '$flag-blue', width: 12 },
    ],
    authorizedDevices: ['num'],
    frame: 'none',
  },

  {
    id: 'army-afrm',
    name: 'Armed Forces Reserve Medal (Army)',
    branch: ['us-army'],
    aliasOf: 'armed-forces-reserve',
    authorizedDevices: ['hg', 'md', 'num'],
  },

  {
    id: 'army-ndsm',
    name: 'National Defense Service Medal (Army)',
    branch: ['us-army'],
    aliasOf: 'national-defense-service',
    authorizedDevices: ['stc'],
  },

  {
    id: 'army-gwots',
    name: 'Global War on Terrorism Service Medal (Army)',
    branch: ['us-army'],
    aliasOf: 'gwot-service',
    authorizedDevices: [],
  },

  {
    id: 'army-icm',
    name: 'Iraq Campaign Medal (Army)',
    branch: ['us-army'],
    aliasOf: 'iraq-campaign',
    authorizedDevices: ['stc'],
  },

  {
    id: 'army-swasm',
    name: 'Southwest Asia Service Medal (Army)',
    branch: ['us-army'],
    aliasOf: 'southwest-asia-service',
    authorizedDevices: ['stc'],
  },

  {
    id: 'army-mfo',
    name: 'Multinational Force and Observers Medal (Army)',
    branch: ['us-army'],
    aliasOf: 'mfo-medal',
    authorizedDevices: ['num'],
  },

  // ─── UNIT AWARDS ──────────────────────────────────────────────────────────

  {
    id: 'army-puc',
    name: 'Presidential Unit Citation (Army)',
    branch: ['us-army'],
    // Source: 32 CFR 578 (2007)
    stripes: [
      { color: '$ultramarine-blue', width: 88 },
    ],
    authorizedDevices: ['olc'],
    frame: 'gold',
  },

  {
    id: 'army-vua',
    name: 'Valorous Unit Award',
    branch: ['us-army'],
    // Source: MIL-DTL-11589/155
    stripes: [
      { color: '$old-glory-red', width: 24 },
      { color: '$ultramarine-blue', width: 4 },
      { color: '$white', width: 1 },
      { color: '$ultramarine-blue', width: 6 },
      { color: '$white', width: 6 },
      { color: '$old-glory-red', width: 6 },
      { color: '$white', width: 6 },
      { color: '$ultramarine-blue', width: 6 },
      { color: '$white', width: 1 },
      { color: '$ultramarine-blue', width: 4 },
      { color: '$old-glory-red', width: 24 },
    ],
    authorizedDevices: ['olc'],
    frame: 'gold',
  },

  {
    id: 'army-muc',
    name: 'Army Meritorious Unit Commendation',
    branch: ['us-army'],
    // Source: MIL-DTL-11589/92
    stripes: [
      { color: '$scarlet', width: 88 },
    ],
    authorizedDevices: ['olc'],
    frame: 'gold',
  },

  {
    id: 'army-jmua',
    name: 'Joint Meritorious Unit Award (Army)',
    branch: ['us-army'],
    aliasOf: 'joint-meritorious-unit',
    authorizedDevices: ['olc'],
  },

  // ─── STATE NATIONAL GUARD AWARDS ──────────────────────────────────────────

  {
    id: 'in-long-service',
    name: 'Indiana Long Service Medal',
    branch: ['us-army'],
    // Color order: HQ-INNG 600-8-22, 3-2. Its widths add up to 1-9/16", more than the ribbon,
    // so these are estimated from a photograph.
    stripes: [
      { color: '$myrtle-green',  width: 9 },
      { color: '$old-glory-red', width: 9 },
      { color: '$goldenlight',   width: 5 },
      { color: '$myrtle-green',  width: 8 },
      { color: '$goldenlight',   width: 6 },
      { color: '$myrtle-green',  width: 5 },
      { color: '$black',         width: 4 },
      { color: '$myrtle-green',  width: 5 },
      { color: '$goldenlight',   width: 6 },
      { color: '$myrtle-green',  width: 8 },
      { color: '$goldenlight',   width: 5 },
      { color: '$old-glory-red', width: 9 },
      { color: '$myrtle-green',  width: 9 },
    ],
    authorizedDevices: ['dsk'],
    frame: 'none',
  },
];
