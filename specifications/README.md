# Ribbon specifications

The official designs that RackSpec's ribbons must match, in one folder for each collection, such as
[us/](us/ribbons.json) for `collections/us.json`. The tests check the ribbon data against these files on every
pull request and before every deploy, and the finished US drawings too. Other applications can read the
same files.

- `ribbons.json`: each ribbon's stripes in order, as width and color number, with the source.
- `yarns.json`: the source's own color numbers or names, with their name, palette key and screen color.
- `dimensions.json`: `unit`, which is `in` or `mm`, then ribbon and device sizes.

Every width and size is text without its unit, such as `"1 3/8"` or `"32"`.

A record in `ribbons.json` can also have these. What it leaves out, the ribbon must not have:

| Property | Meaning |
| --- | --- |
| `orientation` | `horizontal`, with the stripes from top to bottom |
| `angle` | Degrees that the stripes lean clockwise from vertical |
| `repeat` | Width of one run of the stripes, measured across them. The stripes must add up to it |
| `width` | This ribbon's width, if it is not `ribbonWidth` |
| `frame` | `gold` or `silver` |
| `stars` | Woven stars: `count`, `diameter` and `yarn` |

Without a `repeat`, stripes must add up to the width of the ribbon. Horizontal ones add up to
`horizontalWeaveWidth`, or the height if there is none, and slanted ones to any total.

## Status

- `official`: transcribed from the regulation or specification itself. For the US, 32 CFR 578 or a
  MIL-DTL-11589 sheet.
- `secondary`: transcribed from a source that is not official.
- `unsourced`: no reliable widths found. The `reason` is given, and the stripes are left out. For the US, only
  the picture in `tests/gallery` guards these designs.

## Adding a country

1. Write `<id>/dimensions.json`, `<id>/yarns.json` and `<id>/ribbons.json` here from the sources. A source with
   no color numbers can use its color names. `hex` is `null` when no screen color is published.
2. Write `collections/<id>.json` (see [SPEC.md, section 9](../SPEC.md#9-collections)).
3. Run `npm test`. It finds both by their name, and lists every difference between them.

An application with its own collection can compare the two with `checkDesigns(collection, { dimensions, yarns, ribbons })`.

## Changing a file here

Change these files only to match the source they cite, never to make a test pass. To add a
ribbon, add its record here from the source first, then the artwork in the collection.

US sources: [32 CFR 578](https://www.govinfo.gov/content/pkg/CFR-2007-title32-vol3/pdf/CFR-2007-title32-vol3-part578.pdf),
[MIL-DTL-11589 sheets](https://badgesinsignia.emilspec.com/MIL-DTL-11589-101/index.html) (the number after the slash is the sheet) and
[yarn colors](https://generalstaff.org/BBOW/Colors/US_Military_Heraldic_Colors.htm).
Yarn numbers with no `hex` are metallic golds, whose published match looks brown on a screen.

## Poland

`pl-ribbons.json` holds the designs in [collections/pl.json](../collections/pl.json), checked by `tests/pl.test.ts`.
It is a separate file because `ribbons.json` works in inches and US yarn numbers. Each stripe is its width in
millimeters, the color as the Polish regulation names it, and its name in the collection without `pl-`.

- `width` is the ribbon's own width. RackSpec draws every ribbon 1 3/8 inches wide, which is close to the uniform
  35 mm that § 28(3) of the presidential regulation allows. The proportions are kept.
- `official` means that the regulation's text gives every stripe, its width and its order. With `estimated`, the `note`
  says what had to be inferred.
- Stripes "on the sides" (*po bokach*) are read as lying at the very edge, because the regulation gives a distance
  from the edge for the ribbons where there is one.
- The regulations name colors without a code, so the screen colors are estimates.
- The ribbons in the collection are in order of precedence: §§ 15 and 16 of the presidential regulation, then the
  ministry's medals. The place of the Polish Army Medal among those medals, and the order of the stars, are
  not confirmed. The three crosses of merit with swords rank equally, and so do the three without.
- Class rosettes, grade bars, swords, numerals and repeat-award bars are not drawn yet, so the classes or grades of
  one award look the same.

Sources: Dz.U. 1992 no. 90 item 452 (as amended), Dz.U. 2007 no. 151 item 1074, Dz.U. 2010 no. 32 item 170,
Dz.U. 2012 item 625, and Dz.U. 2023 items 2158, 2177 and 2181. They were read as online text, without the color plates.
