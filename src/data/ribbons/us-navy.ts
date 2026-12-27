/**
 * US Navy ribbon registry.
 * Stripe widths are in 64ths of an inch and total 88 (1-3/8"). Each ribbon names its source:
 * 32 CFR 578 (Army decorations, medals and ribbons) or a MIL-DTL-11589 ribbon sheet.
 */
import type { RibbonDefinition } from '../../types.js';
import { MOH_STARS } from './moh-stars.js';

export const NAVY_RIBBONS: RibbonDefinition[] = [

  // ─── PERSONAL DECORATIONS ─────────────────────────────────────────────────

  {
    id: 'navy-moh',
    name: 'Medal of Honor (Navy)',
    branch: ['us-navy', 'us-usmc'],
    // Source: MIL-DTL-11589/83
    stripes: [
      { color: '$bluebird', width: 88 },
    ],
    stars: MOH_STARS,
    authorizedDevices: [],
    frame: 'none',
  },

  {
    id: 'navy-cross',
    name: 'Navy Cross',
    branch: ['us-navy', 'us-usmc'],
    // Source: MIL-DTL-11589/101
    stripes: [
      { color: '$navy-blue', width: 36 },
      { color: '$white',     width: 16 },
      { color: '$navy-blue', width: 36 },
    ],
    authorizedDevices: ['st', 'vd'],
    frame: 'none',
  },

  {
    id: 'navy-dsm',
    name: 'Navy Distinguished Service Medal',
    branch: ['us-navy', 'us-usmc'],
    // Source: MIL-DTL-11589/102
    stripes: [
      { color: '$navy-blue', width: 36 },
      { color: '$lemon-yellow', width: 16 },
      { color: '$navy-blue', width: 36 },
    ],
    authorizedDevices: ['st'],
    frame: 'none',
  },

  {
    id: 'navy-ss',
    name: 'Silver Star (Navy/USMC)',
    branch: ['us-navy', 'us-usmc'],
    aliasOf: 'silver-star',
    authorizedDevices: ['st', 'vd'],
  },

  {
    id: 'navy-lom',
    name: 'Legion of Merit (Navy/USMC)',
    branch: ['us-navy', 'us-usmc'],
    aliasOf: 'legion-of-merit',
    authorizedDevices: ['st', 'vd'],
  },

  {
    id: 'navy-dfc',
    name: 'Distinguished Flying Cross (Navy/USMC)',
    branch: ['us-navy', 'us-usmc'],
    aliasOf: 'distinguished-flying-cross',
    authorizedDevices: ['st', 'vd'],
  },

  {
    id: 'navy-marine-corps-medal',
    name: 'Navy and Marine Corps Medal',
    branch: ['us-navy', 'us-usmc'],
    // Source: MIL-DTL-11589/106
    stripes: [
      { color: '$navy-blue', width: 30 },
      { color: '$old-gold', width: 28 },
      { color: '$apple-red', width: 30 },
    ],
    authorizedDevices: ['st'],
    frame: 'none',
  },

  {
    id: 'navy-bsm',
    name: 'Bronze Star Medal (Navy/USMC)',
    branch: ['us-navy', 'us-usmc'],
    aliasOf: 'bronze-star',
    authorizedDevices: ['st', 'vd'],
  },

  {
    id: 'navy-ph',
    name: 'Purple Heart (Navy/USMC)',
    branch: ['us-navy', 'us-usmc'],
    aliasOf: 'purple-heart',
    authorizedDevices: ['st'],
  },

  {
    id: 'navy-msm',
    name: 'Meritorious Service Medal (Navy/USMC)',
    branch: ['us-navy', 'us-usmc'],
    aliasOf: 'meritorious-service',
    authorizedDevices: ['st'],
  },

  {
    id: 'navy-am',
    name: 'Air Medal (Navy/USMC)',
    branch: ['us-navy', 'us-usmc'],
    aliasOf: 'air-medal',
    authorizedDevices: ['st', 'num', 'vd'],
  },

  {
    id: 'navy-commendation',
    name: 'Navy and Marine Corps Commendation Medal',
    branch: ['us-navy', 'us-usmc'],
    // Source: MIL-DTL-11589/100
    stripes: [
      { color: '$myrtle-green', width: 8 },
      { color: '$white', width: 12 },
      { color: '$myrtle-green', width: 48 },
      { color: '$white', width: 12 },
      { color: '$myrtle-green', width: 8 },
    ],
    authorizedDevices: ['st', 'vd'],
    frame: 'none',
  },

  {
    id: 'navy-achievement',
    name: 'Navy and Marine Corps Achievement Medal',
    branch: ['us-navy', 'us-usmc'],
    // Source: MIL-DTL-11589/133
    stripes: [
      { color: '$irish-green', width: 12 },
      { color: '$orange', width: 12 },
      { color: '$irish-green', width: 40 },
      { color: '$orange', width: 12 },
      { color: '$irish-green', width: 12 },
    ],
    authorizedDevices: ['st', 'vd'],
    frame: 'none',
  },

  // ─── UNIT AWARDS ──────────────────────────────────────────────────────────

  {
    id: 'navy-puc',
    name: 'Navy Presidential Unit Citation',
    branch: ['us-navy', 'us-usmc'],
    // Source: MIL-DTL-11589/125
    // Woven vertically but worn with the blue at the top
    orientation: 'horizontal',
    stripes: [
      { color: '$cobalt-blue', width: 34 },
      { color: '$old-gold', width: 12 },
      { color: '$apple-red', width: 34 },
    ],
    authorizedDevices: ['stc'],
    frame: 'none',
  },

  {
    id: 'navy-nuc',
    name: 'Navy Unit Commendation',
    branch: ['us-navy', 'us-usmc'],
    // Source: MIL-DTL-11589/107
    stripes: [
      { color: '$ultramarine-blue', width: 8 },
      { color: '$air-force-yellow', width: 8 },
      { color: '$cardinal-red', width: 8 },
      { color: '$myrtle-green', width: 40 },
      { color: '$cardinal-red', width: 8 },
      { color: '$air-force-yellow', width: 8 },
      { color: '$ultramarine-blue', width: 8 },
    ],
    authorizedDevices: ['stc'],
    frame: 'none',
  },

  {
    id: 'navy-muc',
    name: 'Navy Meritorious Unit Commendation',
    branch: ['us-navy', 'us-usmc'],
    // Source: MIL-DTL-11589/167
    stripes: [
      { color: '$green', width: 26 },
      { color: '$air-force-yellow', width: 4 },
      { color: '$ultramarine-blue', width: 6 },
      { color: '$air-force-yellow', width: 4 },
      { color: '$scarlet', width: 8 },
      { color: '$air-force-yellow', width: 4 },
      { color: '$ultramarine-blue', width: 6 },
      { color: '$air-force-yellow', width: 4 },
      { color: '$green', width: 26 },
    ],
    authorizedDevices: ['stc'],
    frame: 'none',
  },

  {
    id: 'navy-e',
    name: 'Navy "E" Ribbon',
    branch: ['us-navy'],
    // Source: MIL-DTL-11589/227
    stripes: [
      { color: '$old-gold', width: 4 },
      { color: '$white', width: 8 },
      { color: '$navy-blue', width: 64 },
      { color: '$white', width: 8 },
      { color: '$old-gold', width: 4 },
    ],
    authorizedDevices: [],
    frame: 'none',
  },

  // ─── CONDUCT / GOOD CONDUCT ───────────────────────────────────────────────

  {
    id: 'navy-gcm',
    name: 'Navy Good Conduct Medal',
    branch: ['us-navy'],
    // Source: MIL-DTL-11589/70
    stripes: [
      { color: '$rally-red', width: 88 },
    ],
    authorizedDevices: ['stc'],
    frame: 'none',
  },

  // ─── SERVICE RIBBONS ──────────────────────────────────────────────────────

  {
    id: 'navy-expeditionary',
    name: 'Navy Expeditionary Medal',
    branch: ['us-navy'],
    // Source: MIL-DTL-11589/103
    stripes: [
      { color: '$ultramarine-blue', width: 8 },
      { color: '$star-yellow', width: 24 },
      { color: '$ultramarine-blue', width: 24 },
      { color: '$star-yellow', width: 24 },
      { color: '$ultramarine-blue', width: 8 },
    ],
    authorizedDevices: ['stc'],
    frame: 'none',
  },

  {
    id: 'navy-sea-service-deployment',
    name: 'Sea Service Deployment Ribbon',
    branch: ['us-navy', 'us-usmc'],
    // Source: MIL-DTL-11589/273
    stripes: [
      { color: '$navy-blue', width: 10 },
      { color: '$scarlet', width: 10 },
      { color: '$old-gold', width: 10 },
      { color: '$teal-blue', width: 6 },
      { color: '$grotto-blue', width: 16 },
      { color: '$teal-blue', width: 6 },
      { color: '$old-gold', width: 10 },
      { color: '$scarlet', width: 10 },
      { color: '$navy-blue', width: 10 },
    ],
    authorizedDevices: ['stc'],
    frame: 'none',
  },

  {
    id: 'navy-arctic-service',
    name: 'Navy Arctic Service Ribbon',
    branch: ['us-navy'],
    // Source: MIL-DTL-11589/318
    stripes: [
      { color: '$oriental-blue', width: 20 },
      { color: '$ostende-blue', width: 4 },
      { color: '$forget-me-not', width: 4 },
      { color: '$white', width: 8 },
      { color: '$forget-me-not', width: 2 },
      { color: '$ostende-blue', width: 2 },
      { color: '$oriental-blue', width: 2 },
      { color: '$navy-blue', width: 4 },
      { color: '$oriental-blue', width: 2 },
      { color: '$ostende-blue', width: 2 },
      { color: '$forget-me-not', width: 2 },
      { color: '$white', width: 8 },
      { color: '$forget-me-not', width: 4 },
      { color: '$ostende-blue', width: 4 },
      { color: '$oriental-blue', width: 20 },
    ],
    authorizedDevices: [],
    frame: 'none',
  },

  {
    id: 'navy-overseas-service',
    name: 'Navy and Marine Corps Overseas Service Ribbon',
    branch: ['us-navy', 'us-usmc'],
    // Source: MIL-DTL-11589/324
    stripes: [
      { color: '$grotto-blue', width: 8 },
      { color: '$golden-yellow', width: 4 },
      { color: '$navy-blue', width: 20 },
      { color: '$golden-yellow', width: 4 },
      { color: '$scarlet', width: 16 },
      { color: '$golden-yellow', width: 4 },
      { color: '$navy-blue', width: 20 },
      { color: '$golden-yellow', width: 4 },
      { color: '$grotto-blue', width: 8 },
    ],
    authorizedDevices: [],
    frame: 'none',
  },

  {
    id: 'navy-ndsm',
    name: 'National Defense Service Medal (Navy)',
    branch: ['us-navy'],
    aliasOf: 'national-defense-service',
    authorizedDevices: ['stc'],
  },
];
