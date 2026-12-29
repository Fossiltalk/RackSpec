# Ribbon specifications

The official designs that RackSpec's ribbons must match, in one folder for each collection, such as
[us/](us/ribbons.json) for `collections/us.json`. On every pull request and before every deploy, the tests
check each collection against these files, and then the finished drawing of every ribbon, device and row. Other
applications can read the same files.

- `ribbons.json`: each ribbon's stripes in order, as width and color number, with the source.
- `yarns.json`: every color of the collection, by the source's own number or name. Each has a `name`, the
  `palette` key that shows it, and `hex`, its published screen color. If none is published, `hex` is `null` and
  `accepted` is the screen color that was chosen. The tests hold a color to either one, but only `hex` is official.
- `dimensions.json`: `unit`, which is `in` or `mm`, then `ribbonWidth` and `ribbonHeight`, and
  `ribbonGap` if the collection sets a `gap`. If the source forbids a gap, write `"0"` here and `"0 mm"` there. It can
  also have `evenWidth`, if the source lets a wearer have all ribbons at one width, a `source`, and `unsourced`, with the reason for each size that no source gives, such as
  `{"ribbonHeight": "No source found. Taken from a similar country."}`. The US file also has the sizes of the built-in devices.
- `devices.json`, if the collection adds devices: each one's `status` and `source` as for ribbons, `height`,
  `width` if the source gives it, `materials`, `count` and `stack` as in the collection, and `colors`, the color numbers of the parts that
  have a `fill`.
- `branches.json`, if a branch has rows, groups, a device style or a ribbon size of its own: for each one its
  `source`, or the `status` `unsourced` and a `reason`, and any of `deviceStyle`, `rowLength`, `shortRow` (`top` or
  `bottom`), `rowShift` (with a minus sign if the upper rows sit to the left), `edge` (`left`, `right` or `none`), `lapel` and `groups` as in the
  collection, `ribbonWidth`, `ribbonHeight`, `ribbonGap` and `evenWidth`. What a record leaves out must have the usual value.
- `unrecorded.json`, if something in the collection has not been compared with a source yet: `authorizedDevices` with the
  reason. It is then not checked, so a new country should not need it.
- `precedence.json`, if the collection has any order of precedence: for each branch its `source`, and `order` as
  in the collection.

In `branches.json` and `precedence.json`, a record named `*` is for every branch. A branch's own record adds to it or
replaces parts of it.

Every width and size is text without its unit, such as `"1 3/8"` or `"32"`.

A record in `ribbons.json` can also have these. What it leaves out, the ribbon must not have:

| Property | Meaning |
| --- | --- |
| `branch` | Branches that wear it, or `["*"]` for all. Give it in every record or in none: without it, nothing checks who wears an award |
| `orientation` | `horizontal`, with the stripes from top to bottom |
| `angle` | Degrees that the stripes lean clockwise from vertical |
| `repeat` | Width of one run of the stripes, measured across them. The stripes must add up to it |
| `width` | This ribbon's width, if it is not `ribbonWidth` |
| `frame` | `gold` or `silver` |
| `devices` | Devices that are part of the award, as in the collection |
| `authorizedDevices` | Devices that can be added to it, as in the collection, in any order |
| `stars` | Woven stars: `count`, `diameter` and `yarn` |

Without a `repeat`, stripes must add up to the width of the ribbon. Horizontal ones add up to
`horizontalWeaveWidth`, or the height if there is none, and slanted ones to any total.

A second code for a ribbon needs a record only if it sets its own `devices` or `authorizedDevices`, or if other branches wear it:
a `status`, a `source` and those, without stripes.

## What the records do not cover

The shape of a device, the design of an `unsourced` ribbon and the names of awards and devices have nothing to be compared
with here. The first two are guarded by pictures in `tests/country-<id>/gallery/`. The first run on your computer makes
them. Compare them with the source yourself and commit them, because after that the tests only notice a change.
Names are not checked at all. Who wears an award is checked only in a folder whose records have `branch`, which
the US ones do not have yet.

## Status

- `official`: transcribed from the regulation or specification itself. For the US, 32 CFR 578 or a
  MIL-DTL-11589 sheet.
- `secondary`: transcribed from a source that is not official.
- `measured`: measured from an official picture or a real ribbon, because no source gives the numbers. The `source` says
  which one.
- `unsourced`: no reliable widths found. The `reason` is given, and the stripes are left out. For the US, only
  the picture in `tests/country-us/gallery` guards these designs.

## Adding a country

1. Write `<id>/dimensions.json`, `<id>/yarns.json` and `<id>/ribbons.json` here from the sources. A source with
   no color numbers can use its color names. Add `devices.json`, `branches.json` and `precedence.json` if the country needs them.
2. Write `collections/<id>.json` (see [SPEC.md, section 9](../SPEC.md#9-collections)).
3. Run `npm test -- --project country-<id>`. It finds both by their name, and lists every difference between them.
   Tests that only this country needs go in `tests/country-<id>/`.

An application with its own collection can compare the two with `checkDesigns(collection, official)`, where
`official` has the content of each file under its name: `dimensions`, `yarns`, `ribbons`, `devices`, `branches`,
`precedence` and `unrecorded`.

## Changing a file here

Change these files only to match the source they cite, never to make a test pass. To add a
ribbon, add its record here from the source first, then the artwork in the collection.

US sources: [32 CFR 578](https://www.govinfo.gov/content/pkg/CFR-2007-title32-vol3/pdf/CFR-2007-title32-vol3-part578.pdf),
[MIL-DTL-11589 sheets](https://badgesinsignia.emilspec.com/MIL-DTL-11589-101/index.html) (the number after the slash is the sheet) and
[yarn colors](https://generalstaff.org/BBOW/Colors/US_Military_Heraldic_Colors.htm).
Yarn numbers with no `hex` are metallic golds, whose published match looks brown on a screen. Colors under
"no yarn" are in the palette for custom ribbons, and match no yarn number.

Polish sources, in the [Journal of Laws](https://isap.sejm.gov.pl/) (Dz.U.):

- State awards: Dz.U. 1992 no. 90 item 452, changed by 2006 no. 196 item 1445, 2007 no. 151 item 1075, 2010 no. 221
  item 1448, 2012 item 590, 2018 item 2076 and 2022 item 1376.
- Stars: 2007 no. 151 item 1074, 2010 no. 32 item 170 and 2012 item 625.
- Ministry of National Defence medals: 2023 items 2158, 2177 and 2181. How soldiers wear ribbons: 2021 item 1436.

The regulations name colors without a code, so `yarns.json` uses the Polish names. The screen colors are
sampled from the official drawings where there is one, and the notes in the collection say which. The regulations rank the stars
together, and do not say where the Polish Army Medal goes among the ministry's medals. It is placed last. Upper rows shift to the
viewer's left, because the 2021 rules have each row stand out 2 mm further, parallel to the sleeve seam.
Stripes "on the sides" (*po bokach*) are read as lying at the very edge, which the drawings of the Military, Naval and Air Force Crosses of Merit show.
