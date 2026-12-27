/**
 * Named color palette (§13.3).
 * Maps palette slug names to sRGB hex values.
 *
 * Five-digit numbers are the Defense Department's heraldic yarn numbers, which the ribbon
 * specifications use. Unless marked "approximate", a numbered color's hex is the published
 * Pantone match for that yarn or within a shade of it:
 * https://generalstaff.org/BBOW/Colors/US_Military_Heraldic_Colors.htm
 * The physical yarn is authoritative; these values are for screens.
 */
export const PALETTE: Record<string, string> = {
  // ─── Reds / Purples ─────────────────────────────────────────────────────────
  'old-glory-red':        '#BF0A30',  // 67156, PMS 200
  'scarlet':              '#CC0000',  // 67111, approximate: kept brighter than Old Glory Red
  'cardinal-red':         '#BA0C2F',  // 67155, PMS 200
  'apple-red':            '#D50032',  // 67153, PMS 199
  'crimson':              '#A50050',  // 67112, PMS 220
  'brick-red':            '#862633',  // 67113, PMS 202
  'soldier-red':          '#6F263D',  // 67157, PMS 209
  'rally-red':            '#6F263D',  // 67159, PMS 209
  'purple-heart-purple':  '#7851A9',  // approximate
  'imperial-purple':      '#981E97',  // 67161, PMS 254
  'purple-violet':        '#4B2D7F',  // Deeper violet/purple

  // ─── Blues ──────────────────────────────────────────────────────────────────
  'old-glory-blue':       '#002868',  // 67178, PMS 280
  'imperial-blue':        '#004B8D',  // 67175, approximate
  'ultramarine-blue':     '#001489',  // 67118, PMS Reflex Blue
  'bluebird':             '#7BAFD4',  // 67117, PMS 542
  'grotto-blue':          '#00C1D4',  // 67165, PMS 3115
  'navy-blue':            '#041E42',  // 67179, PMS 282
  'flag-blue':            '#041E42',  // 67124, PMS 282
  'cobalt-blue':          '#00205B',  // 67122, PMS 281
  'oriental-blue':        '#0072CE',  // 67172, PMS 285
  'yale-blue':            '#0072CE',  // 67176, PMS 285
  'ostende-blue':         '#7BAFD4',  // 67170, PMS 542
  'forget-me-not':        '#9ADBE8',  // 67168, PMS 304
  'teal-blue':            '#00708C',  // approximate
  'sky-blue':             '#87CEEB',  // Light sky blue

  // ─── Greens ─────────────────────────────────────────────────────────────────
  'green':                '#215732',  // 67129, PMS 357
  'myrtle-green':         '#007A33',  // 67190, PMS 356
  'irish-green':          '#00843D',  // 67189, PMS 348
  'primitive-green':      '#009A44',  // 67188, PMS 347
  'gherkin-green':        '#4A7729',  // 67183, PMS 364
  'emerald':              '#64A70B',  // 67128, PMS 369
  'mosstone-green':       '#7A9A01',  // 67127, PMS 377
  'jungle-green':         '#115740',  // 67191, PMS 343

  // ─── Yellows / Golds / Oranges ──────────────────────────────────────────────
  'golden-yellow':        '#FFCD00',  // 67104, PMS 116
  'air-force-yellow':     '#FFD100',  // 67103, PMS 109
  'star-yellow':          '#FDDA25',  // 67145, PMS 115
  'lemon-yellow':         '#FBDE40',  // 67144, PMS 114
  'goldenlight':          '#FFC658',  // 67107, PMS 135
  'old-gold':             '#C5A028',  // 67105, approximate: PMS 871 is a metallic ink that looks brown on screen
  'gold':                 '#C5A028',  // Metallic gold, for frames and devices
  'golden-orange':        '#D97B0E',  // approximate
  'orange':               '#FC4C02',  // 67110, PMS 1655
  'persian-orange':       '#DC7B39',  // approximate

  // ─── Earth / Neutrals ───────────────────────────────────────────────────────
  'chamois':              '#C5B783',  // 67142, PMS 4525
  'earth-brown':          '#603D20',  // 67136, PMS 161
  'spice-brown':          '#73391D',  // 67196, PMS 168
  'buff':                 '#F0DC82',  // Light buff/straw

  // ─── Monochrome ─────────────────────────────────────────────────────────────
  'black':                '#000000',  // 67138
  'white':                '#FFFFFF',  // 67101
  'silver':               '#A8A9AD',  // Metallic silver
};
