# Ribbon specifications

The official designs that RackSpec's ribbons must match. `tests/specifications.test.ts` checks
the ribbon data and the finished SVG against these files on every pull request and before every
deploy. Other applications can read the same files.

- `ribbons.json`: each ribbon's stripes in order, as width in inches and yarn number, with the source.
- `yarns.json`: the Defense Department yarn numbers, with their name, palette key and screen color.
- `dimensions.json`: ribbon, unit emblem, star and oak leaf cluster sizes in inches.

Fractions of an inch are written as text, such as `"1 3/8"`.

## Status

- `official`: transcribed from 32 CFR 578 or a MIL-DTL-11589 sheet.
- `secondary`: transcribed from a source that is not official.
- `unsourced`: no reliable widths found. The reason is given, and only the picture in
  `tests/gallery` guards the design.

## Changing a file here

Change these files only to match the source they cite, never to make a test pass. To add a
ribbon, add its record here from the source first, then the artwork in `src/data/ribbons`.

Sources: [32 CFR 578](https://www.govinfo.gov/content/pkg/CFR-2007-title32-vol3/pdf/CFR-2007-title32-vol3-part578.pdf),
[MIL-DTL-11589 sheets](https://badgesinsignia.emilspec.com/MIL-DTL-11589-101/index.html) (the number after the slash is the sheet) and
[yarn colors](https://generalstaff.org/BBOW/Colors/US_Military_Heraldic_Colors.htm).
Yarn numbers with no `hex` are metallic golds, whose published match looks brown on a screen.
