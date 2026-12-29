# RackSpec v1

RackSpec describes a military ribbon rack as one line of text. This document defines version 1.

Sections 1 to 5 and 7 define the text, so that anyone can write a reader for it. The shared test cases in
[conformance/](conformance/README.md) check that two readers agree.

The original specification was lost. This one was rebuilt from the code and its tests, and
`tests/docs.test.ts` keeps the two in step. Where the code does not show what was intended, the
text carries a mark such as **[Q2]**. Those questions are listed in [section 11](#11-open-questions).

## 1. Format

A rack is a list of parts separated by `;`, in this order:

```
rack/v1 ; header fields ; main rows ; right-breast rows
```

```
rack/v1;br:us-army;rw:3;army-msm|army-bsm~olcb1.vd,army-ph,army-arcom;army-puc
```

| Character | Separates |
| --- | --- |
| `;` | the version, header fields and row blocks |
| `\|` | rows in a block |
| `,` | ribbons in a row |
| `~` | a ribbon from its decorations |
| `.` | decorations on one ribbon |

The version must come first and must be exactly `rack/v1`. Spaces, tabs and line breaks around
fields, ribbons, stripes and decorations are ignored. Empty rows and ribbons, such as a stray comma
leaves, are skipped. The header and the main rows are required; the right-breast rows are not.

### 1.1 Base64url

The whole string may be base64url-encoded, for use in links. Text that does not start with
`rack/v` is decoded first, as UTF-8, and used if the result does. Padding is optional.

### 1.2 Grammar

This is the whole syntax, in the notation of the [XML specification](https://www.w3.org/TR/xml/#sec-notation).
Text that does not match it is an error (see section 7).

```ebnf
rack       ::= s "rack/v1" s (";" s field s)* (";" rows)+
field      ::= key s ":" [^;]*
key        ::= [A-Za-z0-9-]+

rows       ::= row ("|" row)*
row        ::= ribbon ("," ribbon)*
ribbon     ::= s | s (code | stripes) s ("~" list)?
code       ::= [a-z0-9-]+

stripes    ::= "[" stripe ("_" stripe)* "]"
stripe     ::= s color s "=" s width s
color      ::= hex | other
hex        ::= "#" digit digit digit digit digit digit
digit      ::= [0-9A-F]
other      ::= [^#x23#x20#x9#xD#xA=_;|,~#x5B#x5D] [^=_;|,~#x5B#x5D]*
width      ::= [1-9] [0-9]? [0-9]? [0-9]?

list       ::= decoration ("." decoration)*
decoration ::= [^;|,.]*
s          ::= [#x20#x9#xD#xA]*
```

A part is a field when it starts with a key and a colon. The first part that does not ends the
header, and every part after it is a block of rows.

A decoration can be any text, so that later versions can add new kinds. This version knows:

```ebnf
frame      ::= "@f:" ("gold" | "silver" | "none")
device     ::= type material? count? position? | type ":" text position?
type       ::= [a-z] [a-z]+
material   ::= [bsgw]
count      ::= [1-9] [0-9]*
text       ::= [A-Za-z0-9-]+
position   ::= "@" [clr]
```

Only the types that list materials in 5.2 take a material letter. Where a code can be read in two
ways, the longest type wins: `stcb2` is two bronze `stc`, not an `st`. A type has at most 12 letters.

### 1.3 Later additions

Version 1 has no minor versions. It grows by adding header fields, field values, ribbon codes, color
names and decorations, and an older reader draws what it knows:

| It meets | It does |
| --- | --- |
| An unknown field or decoration | Skips it, with a warning |
| An unknown value of a known field | Uses the default, with a warning |
| An unknown ribbon code | Draws a gray bar, with a warning |
| An unknown color | Draws `#CCCCCC`, with a warning |
| A row block after the second | Skips it, with a warning |

- A change that an older reader would draw wrongly, rather than incompletely, needs `rack/v2`.
- A program that reads a rack and writes it again keeps the unknown fields, decorations, color names
  and row blocks. Only an unknown value of a known field becomes the default.
- Field names and ribbon codes that start with `x-` are for private use. The format will never define one.
- A new device type must not look like a known type with a material letter, such as `stb`.

## 2. Header

Each field is `key:value`. The keys and values below are in lowercase. Fields can come in any order,
before the first row.

| Field | Meaning | Values | Default |
| --- | --- | --- | --- |
| `br` | Branch | see 2.1 | required |
| `ut` | Uniform, see 2.3 | `service`, `dress`, `mess`, `parade`, `working`, `digital` | `service` |
| `dm` | Display mode, see 2.2 | `full`, `top3`, `fav9`, `mini`, `mini-full` | `full` |
| `rw` | Most ribbons in a row | `3`, `4` | `3` |
| `ra` | Alignment of rows with fewer than `rw` ribbons: center, left or right | `c`, `l`, `r` | `c` |
| `sp` | Space between rows: none, 1/8 inch or 1/4 inch **[Q3]** | `0`, `1`, `2` | `0` |
| `tx` | Texture: smooth or woven | `flat`, `grille` | `grille` |

A value that is not listed gives a warning and the default is used. An unknown field gives a warning
and is ignored. If a known field appears twice, the last one counts.

### 2.1 Branch codes

`br` accepts any value made of `a-z`, `0-9` and `-`. A value that no collection has, such as the typo `us-nvy`, gives a warning. The branch affects two things:

- Its collection says how it arranges devices (see 9). `us-navy`, `us-usmc` and `us-uscg` use the
  naval style. The other US branches, and unknown ones, use the Army style (see 5.3).
- A suggestion for a mistyped ribbon code prefers ribbons worn by that branch.

### 2.2 Display mode

`dm` says which awards of the main rows to show. The right breast is always drawn in full.

| Mode | Shows |
| --- | --- |
| `full` | Every ribbon |
| `top3` | The three senior ribbons: the first three listed, in one row. A choice in the Navy and Coast Guard |
| `fav9` | Up to nine ribbons of the wearer's choice, a Coast Guard option. More than nine gives a warning |
| `mini`, `mini-full` | Miniature medals, which hang from their ribbons **[Q2]**. Not drawn yet: ribbon bars are shown, with a warning |

There is no mode for full-size medals, which some dress uniforms use.

### 2.3 Uniform

`ut` does not change the picture. It gives a warning when the rack does not suit the uniform:

- `mess` without a miniature mode, because mess uniforms take miniature medals instead of ribbons.
- `working`, because ribbons are not worn on working uniforms.

Sources for both sections: [Navy Uniform Regulations 5312 to 5315](https://www.mynavyhr.navy.mil/References/US-Navy-Uniforms/Uniform-Regulations/Chapter-5/5301-Awards/),
[DA PAM 670-1, 22-8](https://ar670.com/guide/da-pam-670-1-22-8-miniature-decorations-and-service-medals/)
and [Coast Guard Auxiliary ribbon options](https://ribbons.cgaux.org/basics/).

## 3. Rows

The first row is the top of the rack, and the first ribbon in a row is on the viewer's left.
Ribbons are drawn in the order written. RackSpec does not sort them by precedence.

If any row in a block is longer than `rw`, that whole block is wrapped again with a warning: full
rows at the bottom, and the short row on top.

The second block is the right breast, drawn to the right of the main block **[Q5]**. Further
blocks are ignored with a warning.

## 4. Ribbons

A ribbon is either a code from the registry or a list of stripes. Either can carry decorations.

### 4.1 Ribbon codes

A code uses only `a-z`, `0-9` and `-`, such as `army-bsm`. The
[code list](https://fossiltalk.github.io/RackSpec/ribbons.html) shows a picture of each one. Some awards have more than one code,
which all draw the same ribbon.

An unknown code is drawn as a gray bar, with a warning that suggests the closest known code.

### 4.2 Inline stripes

`[color=width_color=width]` describes a ribbon that is not in the registry, from the viewer's left
to right:

```
rack/v1;br:us-army;[$imperial-blue=4_#FFFFFF=1_$old-glory-red=4_#FFFFFF=1_$imperial-blue=4]~stcb1
```

Widths are whole numbers from 1 to 9999, and only their proportions matter. For a real ribbon, use
64ths of an inch, adding up to 88 (1 3/8 inches).

### 4.3 Colors

A color is `#RRGGBB` in uppercase, or `$` and a palette name such as `$old-glory-red`. The
[code list](https://fossiltalk.github.io/RackSpec/ribbons.html#colors) shows the palette. An unknown name is drawn as `#CCCCCC`,
with a warning.

## 5. Decorations

Decorations follow `~` and are separated by `.`. They are either a frame or a device.

### 5.1 Frames

`@f:gold`, `@f:silver` or `@f:none` sets the frame around a ribbon. Without it, the ribbon gets the
frame given in the registry, such as gold for an Army unit award. `@f:none` removes that frame.
If there are several, the last one
counts. Any other `@` flag is skipped with a warning.

### 5.2 Devices

A device is written in one of these ways, and can end in a position (see 5.3):

| Form | Example | Meaning |
| --- | --- | --- |
| type, material, count | `olcb2` | two bronze oak leaf clusters |
| type | `vd` | a V device |
| type, `:`, text | `num:3` | the numeral 3 |

Materials are `b` bronze, `s` silver, `g` gold and `w` white. Material and count can be left out.
A device is drawn once unless it has a count, up to 10 times. See 7.1 for the limits. A
count or text that the device cannot use is ignored with a warning.

| Code | Device | Materials | Default | Count or text |
| --- | --- | --- | --- | --- |
| `st` | 5/16 inch star, for another award of a decoration | `b`, `s`, `g`, `w` | `g` | count |
| `stc` | 3/16 inch star, for campaigns and service | `b`, `s`, `g`, `w` | `b` | count |
| `olc` | Oak leaf cluster | `b`, `s`, `g`, `w` | `b` | count |
| `hg` | Hourglass | `b`, `s`, `g`, `w` | `b` | count |
| `knt` | Good Conduct clasp | `b`, `s`, `g`, `w` | `b` | count of loops on the one bar |
| `vd` | V, valor | | | |
| `cd` | C, combat | | | |
| `rd` | R, remote | | | |
| `od` | O **[Q6]** | | | |
| `md` | M, mobilized | | | |
| `num` | Numeral | | | text, or a count such as `num3` |
| `dsk` | Round disk with a number, such as years of service | | | text, or a count such as `dsk30` |
| `arr` | Arrowhead | | | |
| `clsp` | Clasp with text | | | text |
| `ros` | Rosette **[Q6]** | | | |
| `mid` | Mention in despatches leaf **[Q6]** | | | |
| `mbr` | Medal bars **[Q6]** | | | count |

Text uses only letters, digits and `-`. A device that cannot be read, or whose code is unknown, is
skipped with a warning. `num`, `dsk` and `clsp` also give a warning when they have no text or
count. A device the registry does not list for that ribbon is still drawn, with a
warning.

### 5.3 Device positions

RackSpec places devices by the branch's regulations, whatever order they are written in. Left and
right here are the viewer's.

- **Army style** (DA PAM 670-1, 22-11): one centered row, in the order arrowhead, hourglass, letter,
  silver clusters and stars, other devices, numeral.
- **Naval style** (Navy Uniform Regulations 5316, 5317 and 5319): a letter is centered, or a silver
  star if there is no letter. The others alternate around it, starting on the left. Numerals go to
  the far right.

`@l`, `@c` or `@r` after a device, as in `vd@l`, places it at the left quarter, center or right
quarter instead. Devices shrink when they do not fit.

## 6. Drawing

The result is one SVG. Sizes below are at the default scale of 96 pixels per inch.

| Item | Pixels | Inches |
| --- | --- | --- |
| Ribbon | 132 × 36 | 1 3/8 × 3/8 |
| Ribbon with a frame | 138 × 54 | 1 7/16 × 9/16 |
| Frame band | 6 | 1/16 |
| Star `st` | 30 | 5/16 |
| Star `stc` | 18 | 3/16 |
| Oak leaf cluster `olc` | 30 | 5/16 |
| Hourglass `hg`, height | 30 | 5/16 |
| Good Conduct clasp `knt`, height | 12 | 1/8 |

- Ribbons in a row are 2 pixels apart, and the two blocks 20 pixels apart.
- Devices are 3 pixels apart, and at least 3 pixels from the ends of the ribbon.
- One framed ribbon in a block widens all its columns, so that they stay aligned.
- Each ribbon is a group labeled with its name, for screen readers.
- The drawing uses no document-wide IDs, so several racks can share a page.

The regulation length of the Good Conduct clasp is 1 3/8 inches, the full width of the ribbon. It is
drawn a little shorter, as it is made.

`specifications/` holds the official ribbon designs and sizes that the drawing is tested against.

## 7. Errors and warnings

An error stops the rack from being drawn. It is a `RackSpecParseError` with one of these codes:

| Code | Cause | Example |
| --- | --- | --- |
| `UNKNOWN_VERSION` | Does not start with `rack/v1` | `rack/v2;br:us-army;army-bsm` |
| `MISSING_BR` | No `br` field, or one with characters it cannot have | `rack/v1;army-bsm` |
| `EMPTY_ROW_BLOCK` | No ribbons in the main rows | `rack/v1;br:us-army` |
| `INVALID_SLUG_CHARS` | A character that ribbon codes cannot have | `rack/v1;br:us-army;Army_BSM` |
| `INVALID_STRIPE` | Brackets that do not match, or a stripe that is not `color=width` | `rack/v1;br:us-army;[$white]` |
| `INVALID_STRIPE_WIDTH` | A stripe width that is not a whole number from 1 to 9999 | `rack/v1;br:us-army;[$white=0]` |
| `INVALID_HEX_COLOR` | A color that is not uppercase `#RRGGBB` | `rack/v1;br:us-army;[#ffffff=1]` |

One more code, `TOO_LONG`, is for a rack over the length in 7.1. When a rack has several errors,
the length is checked first, then the version, `br`, and the rows from left to right.

Every other problem is a warning. The rack is still drawn, and the message goes to the `onWarning`
option with its code, or to the console without one. The wording of a message can change, but its code
does not:

| Warning | Cause |
| --- | --- |
| `UNKNOWN_FIELD` | A header field that is not in section 2 |
| `INVALID_FIELD_VALUE` | A value that its field does not list |
| `EXTRA_BLOCK` | A row block after the second |
| `UNKNOWN_COLOR` | A color that is not hex or in the palette |
| `UNKNOWN_DECORATION` | A decoration that cannot be read, or a device type that is not in 5.2 |
| `DEVICE_DETAIL` | A count or text that the device cannot use, or that it needs and lacks |
| `UNLISTED_DEVICE` | A device the registry does not list for that ribbon |
| `UNKNOWN_RIBBON` | A ribbon code that is not in the registry |
| `UNKNOWN_BRANCH` | A branch that no collection or added ribbon has |
| `ROW_TOO_LONG` | A row longer than `rw`, so the block was wrapped again |
| `TOO_MANY_DEVICES` | More devices than 7.1 allows |
| `DISPLAY` | A rack that does not suit its display mode or uniform |
| `INVALID_REGISTRY_ENTRY` | An added ribbon without its required properties |
| `UNKNOWN_COLLECTION_PART` | A part of a collection that this version does not know |

### 7.1 Limits

Racks often arrive in links, so a short text must not be able to freeze the page that draws it:

| Limit | Most | Beyond it |
| --- | --- | --- |
| Length of the rack, after base64url decoding | 10,000 characters (UTF-16 code units) | `TOO_LONG` error |
| Count of one device | 10 | 10 are drawn, with a warning. A count above 9999 is read as 9999 |
| Devices on one ribbon | 20 | The first 20 are drawn, with a warning |

## 8. Registry entries

The registry is every ribbon that a rack can name. It holds the ribbons of the loaded collections (see 9).
An application can also add single ribbons, or replace ones with the same `id`, through the `registry`
option:

| Property | Meaning |
| --- | --- |
| `id`, `name`, `branch` | Code, award name and list of branch codes. Required |
| `stripes` | List of `{ color, width }`, with colors as in 4.3. Required. Any other color is drawn as `#CCCCCC`, with a warning |
| `orientation` | `vertical` (default) or `horizontal` stripes |
| `stars` | Stars woven into the ribbon, as on the Medal of Honor |
| `authorizedDevices` | Device codes that give no warning. Leave out to allow all |
| `frame` | `none` (default), `gold` or `silver` |

## 9. Collections

A collection is a JSON file with the ribbons, colors and branches of one country or organization.
[collections/us.json](collections/us.json) is built in. An application adds others through the
`collections` option.

```json
{
  "format": "rack-collection/v1",
  "id": "ex",
  "name": "Example",
  "colors": {
    "ex-sea": {"hex": "#0B5563", "note": "Where the color comes from"}
  },
  "branches": {
    "ex-army": {"name": "Example Army", "deviceStyle": "row"},
    "ex-navy": {"name": "Example Navy", "deviceStyle": "centered"}
  },
  "ribbons": [
    {
      "id": "ex-merit",
      "name": "Example Medal of Merit",
      "branch": ["ex-army", "ex-navy"],
      "stripes": "[$ex-sea=20_#FFFFFF=8_$scarlet=32_#FFFFFF=8_$ex-sea=20]",
      "authorizedDevices": ["stc", "clsp"],
      "source": "The regulation that shows the design"
    },
    {
      "id": "ex-navy-merit",
      "name": "Example Medal of Merit (Navy)",
      "branch": ["ex-navy"],
      "aliasOf": "ex-merit"
    }
  ]
}
```

With it loaded, `rack/v1;br:ex-navy;ex-merit~stcb1,[$ex-sea=1]` draws both ribbons. The names of its colors,
branches and ribbons start with its `id` and a hyphen, so two collections never claim the same name, and
an unknown code shows which collection is missing. The US ribbons and colors came first and have no prefix.

| Property | Meaning |
| --- | --- |
| `format` | `rack-collection/v1`. Required |
| `id` | Short code made of `a-z` and `0-9`. Required |
| `name` | Name of the country or organization. Required |
| `colors` | Each color's `hex`, as `#RRGGBB` in uppercase, and an optional `note` |
| `branches` | Each value of `br`, with its `name` and `deviceStyle`: `row` (default) is the Army style and `centered` the naval style of 5.3. A country with one service can use its `id` as the only branch |
| `ribbons` | List of ribbons. Required |

A ribbon has the properties in section 8, with these differences:

- `stripes` is written as in a rack (see 4.2). It can use the collection's colors, the standard colors of 4.3
  and hex.
- `branch` lists codes from `branches`.
- `aliasOf` makes it another code for a ribbon in the same collection. It takes that ribbon's `stripes`,
  `orientation`, `stars` and `frame`, and its `authorizedDevices` unless it lists its own.
- `source` says where the design comes from, and `note` anything else worth knowing.

A collection with a mistake, such as an unknown color, is refused with a list of all its mistakes.
`checkCollection(file)` returns that list without drawing. A property, device or value that this version does not know
is ignored with an `UNKNOWN_COLLECTION_PART` warning, so that later versions can add to the format.

## 10. Examples

Army, with a unit award on the right breast:

```
rack/v1;br:us-army;ut:service;rw:3;tx:grille;army-msm|army-bsm~olcb1.vd,army-ph,army-arcom~olcb2|army-gcm~kntb2,army-ndsm,army-gwots;army-puc~@f:gold
```

Navy, with a V centered and a gold star beside it:

```
rack/v1;br:us-navy;ut:service;navy-achievement~stg1.vd
```

Armed Forces Reserve Medal, with bronze and silver hourglasses and an M:

```
rack/v1;br:us-army;ut:service;army-afrm~hgb.hgs.md
```

## 11. Open questions

These points are described as the code behaves today. The intent behind them needs confirming.

- **Q2.** How do `mini` and `mini-full` differ? The Navy lets the wearer choose the five senior
  medals or all of them, which may be the difference.
- **Q3.** Are 1/8 and 1/4 inch the intended row spacings for `sp:1` and `sp:2`?
- **Q5.** Is the second block meant only for the right breast?
- **Q6.** What are `od`, `ros`, `mid` and `mbr` for? No built-in ribbon lists them.
  Three or more medal bars run off the ribbon, so `mbr` also needs a design.
