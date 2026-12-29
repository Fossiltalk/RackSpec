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
rack/v1;br:us-army;rw:3;army-bsm~olcb1.vd|army-ph,army-msm,army-arcom;army-puc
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
device     ::= type material? (count | ":" text)? position?
type       ::= [a-z] [a-z]+ | [a-z0-9]+ "-" [a-z]+
material   ::= [bsgw]
count      ::= [1-9] [0-9]*
text       ::= word (" "+ word)*
word       ::= (letter | digit | "-")+
position   ::= "@" [clr]
```

Only the types that list materials in 5.2 take a material letter, and the types of a collection that
lists them (see 9.2). Where a code can be read in two ways, the longest type wins: `stcb2` is two bronze
`stc`, not an `st`. A type without a hyphen has at most 12 letters. In text, a letter is any character in
the Unicode categories L and M, such as `ł`, and a digit any in N.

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
| `rw` | Most ribbons in a row | `1`, `2`, `3`, `4`, `5`, `6`, `7`, `8`, `9`, `10` | `3` |
| `ra` | Alignment of rows with fewer than `rw` ribbons, see 3 | `c`, `l`, `r`, `tr` | `c` |
| `sp` | Space between rows: none, 1/8 inch or 1/4 inch **[Q3]** | `0`, `1`, `2` | `0` |
| `tx` | Texture: smooth or woven | `flat`, `grille` | `grille` |
| `wd` | Ribbon widths: each its own, or one for all if the branch allows it, see 9.1 | `own`, `even` | `own` |

A value that is not listed gives a warning and the default is used. An unknown field gives a warning
and is ignored. If a known field appears twice, the last one counts.

### 2.1 Branch codes

`br` accepts any value made of `a-z`, `0-9` and `-`. A value that no collection has, such as the typo `us-nvy`, gives a warning. The branch affects three things:

- Its collection says how large its ribbons are (see 9.1).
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
Ribbons are drawn in the order written. The program that writes a rack puts them in order of precedence, for
which a branch can have a list (see 9.4). One that draws a rack sorts it only when asked to.

If any row in a block is longer than `rw`, that whole block is wrapped again with a warning: full
rows, and a short row on top, or at the bottom if the branch wears it there (see 9.3).

`ra` places a short row in the center (`c`), on the left (`l`) or on the right (`r`), as the viewer sees it.
With `tr`, the top row goes to the right, clear of the lapel, and other short rows are centered. A branch can have
more than one row there, and say how many ribbons they hold (see `lapel` in 9.3).

A branch can shift each row sideways from the one below it (see 9.3).

The second block is the right breast, drawn to the right of the main block **[Q5]**. Further
blocks are ignored with a warning.

## 4. Ribbons

A ribbon is either a code from the registry or a list of stripes. Either can carry decorations.

### 4.1 Ribbon codes

A code uses only `a-z`, `0-9` and `-`, such as `army-bsm`. The
[code list](https://fossiltalk.github.io/RackSpec/ribbons.html) shows a picture of each one. Some awards have more than one code,
which all have the same stripes. In a collection, each code can have its own devices, such as the rosette of one
class of an order (see 9).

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

Materials are `b` bronze, `s` silver, `g` gold and `w` white. A type and material can also take text, as in
`clsps:TEXT`. Material and count can be left out.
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
| `clsp` | Clasp with text | `b`, `s`, `g`, `w` | `g` | text |
| `ros` | Rosette | `b`, `s`, `g`, `w` | `g` | count |
| `mid` | Mention in despatches leaf **[Q6]** | | | |
| `mbr` | Medal bars **[Q6]** | | | count |

Collections can add types, such as `ex-crown` (see 9.2).

Text uses letters and digits of any language, `-`, and spaces between words. Long text on a clasp is drawn
smaller. A device that cannot be read, or whose code is unknown, is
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

The result is one SVG. Sizes below are at the default scale of 96 pixels per inch, for a US branch. Another
country can have its own ribbon size (see 9.1).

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
- Ribbons in a block where one has its own width (see 9.1) have no columns, and sit side by side.
- A frame adds the same amount to a ribbon of any size.
- On ribbons lower than 3/8 inch, devices shrink in proportion.
- Each ribbon is a group labeled with its name, for screen readers.
- The drawing uses no document-wide IDs, so several racks can share a page.

The regulation length of the Good Conduct clasp is 1 3/8 inches, the full width of the ribbon. It is
drawn a little shorter, as it is made.

[specifications/](specifications/README.md) holds the official ribbon designs and sizes that each collection is
tested against.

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
| `INVALID_FIELD_VALUE` | A value that its field does not list, or `wd:even` in a branch that has no `evenWidth` |
| `EXTRA_BLOCK` | A row block after the second |
| `UNKNOWN_COLOR` | A color that is not hex or in the palette |
| `UNKNOWN_DECORATION` | A decoration that cannot be read, or a device type that is not in 5.2 |
| `DEVICE_DETAIL` | A count or text that the device cannot use, or that it needs and lacks |
| `UNLISTED_DEVICE` | A device the registry does not list for that ribbon |
| `UNKNOWN_RIBBON` | A ribbon code that is not in the registry |
| `UNKNOWN_BRANCH` | A branch that no collection or added ribbon has |
| `ROW_TOO_LONG` | A row longer than `rw`, so the block was wrapped again |
| `TOO_MANY_DEVICES` | More devices than 7.1 allows |
| `NO_PRECEDENCE` | A rack to be put in order whose branch has no list for it (see 9.4) |
| `OUT_OF_ORDER` | An award written after a lower one of the same block (see 9.4) |
| `DUPLICATE_AWARD` | An award that is twice in a list for the encoder (see 9.5) |
| `GROUP_LIMIT` | More awards of a group than the branch wears together (see 9.4) |
| `DISPLAY` | A rack that does not suit its display mode, uniform or right breast |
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
| `angle` | Degrees that the stripes lean clockwise from vertical, between -90 and 90. 45 looks like `/` and -45 like `\\`. Not used with `orientation` |
| `repeat` | How far one run of the stripes reaches before it starts again, measured across the stripes, as a fraction of the ribbon's width. Without it, one run covers the ribbon, corner to corner when it is slanted |
| `width` | This ribbon's width in inches, if it is not the usual one |
| `stars` | Stars woven into the ribbon, as on the Medal of Honor: `color`, `diameter` in 88ths of the ribbon's width, and `at`, a list of `[x, y]` centers as fractions of the ribbon's width and height |
| `devices` | Devices that are part of the award, as parsed from a rack. They are drawn before those that a rack adds, and count toward the limits in 7.1 |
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
  "ribbon": {"width": "32 mm", "height": "10 mm"},
  "colors": {
    "ex-sea": {"hex": "#0B5563", "note": "Where the color comes from"}
  },
  "branches": {
    "ex-army": {
      "name": "Example Army", "deviceStyle": "row", "rows": {"short": "bottom", "shift": "2 mm", "lapel": [1, 2]},
      "precedence": ["ex-merit-1", "ex-flying", ["ex-merit", "ex-navy-merit"], "*"],
      "groups": [{"name": "Medal of Merit", "awards": ["ex-merit-1", "ex-merit"]}]
    },
    "ex-navy": {"name": "Example Navy", "deviceStyle": "centered"}
  },
  "devices": {
    "ex-crown": {
      "name": "Crown, for another award",
      "height": "6 mm",
      "box": [20, 12],
      "layers": [{"path": "M2,12L0,2L6,6L10,0L14,6L20,2L18,12Z"}],
      "materials": ["g", "s"],
      "count": true
    }
  },
  "ribbons": [
    {
      "id": "ex-merit",
      "name": "Example Medal of Merit",
      "branch": ["ex-army", "ex-navy"],
      "stripes": "[$ex-sea=20_#FFFFFF=8_$scarlet=32_#FFFFFF=8_$ex-sea=20]",
      "authorizedDevices": ["stc", "clsp", "ex-crown"],
      "source": "The regulation that shows the design"
    },
    {
      "id": "ex-navy-merit",
      "name": "Example Medal of Merit (Navy)",
      "branch": ["ex-navy"],
      "aliasOf": "ex-merit"
    },
    {
      "id": "ex-merit-1",
      "name": "Example Medal of Merit, first class",
      "branch": ["ex-army", "ex-navy"],
      "aliasOf": "ex-merit",
      "devices": "ex-crown"
    },
    {
      "id": "ex-flying",
      "name": "Example Flying Cross",
      "branch": ["ex-army", "ex-navy"],
      "stripes": "[$ex-sea=1_#FFFFFF=1]",
      "angle": 45,
      "repeat": "6 mm"
    }
  ]
}
```

With it loaded, `rack/v1;br:ex-navy;ex-merit-1,ex-flying~ex-crowns2,[$ex-sea=1]` draws all three ribbons. The names
of its colors, branches, devices and ribbons start with its `id` and a hyphen, so two collections never claim the same name, and
an unknown code shows which collection is missing. The US ribbons and colors came first and have no prefix.

| Property | Meaning |
| --- | --- |
| `format` | `rack-collection/v1`. Required |
| `id` | Short code made of `a-z` and `0-9`. Required |
| `name` | Name of the country or organization. Required |
| `ribbon` | Size of its ribbons, see 9.1 |
| `colors` | Each color's `hex`, as `#RRGGBB` in uppercase, and an optional `note` |
| `branches` | Each value of `br`, with its `name`, its own `ribbon` size if it differs, its `rows` (see 9.3), its `precedence`, `rightBreast` and `groups` (see 9.4), and `deviceStyle`: `row` (default) is the Army style and `centered` the naval style of 5.3. A country with one service can use its `id` as the only branch |
| `everyBranch` | What all branches share, with the same properties except `name`, such as one national `precedence`. A branch that sets one of them has its own instead, and keeps the others |
| `devices` | Devices that are not in 5.2, see 9.2 |
| `ribbons` | List of ribbons. Required |
| `samples` | Racks to start from, each with a `name` and a `rack`, the text of a rack with a `br` of this collection. The website offers them |

A ribbon has the properties in section 8, with these differences:

- `stripes` is written as in a rack (see 4.2). It can use the collection's colors, the standard colors of 4.3
  and hex.
- `branch` lists codes from `branches`. `["*"]` stands for all of them.
- `repeat` and `width` are lengths, such as `"6 mm"`.
- `devices` is text, written as after the `~` in a rack, such as `"ros"` or `"ex-crowns2.vd"`. It cannot hold a
  frame. A rack does not repeat these devices: `ex-merit-1~stcb1` draws the crown and a star.
- `aliasOf` makes it another code for a ribbon in the same collection. It takes that ribbon's `stripes`,
  `orientation`, `angle`, `repeat`, `width`, `stars` and `frame`, and its `devices` and
  `authorizedDevices` unless it lists its own. `"devices": ""` means none.
- `source` says where the design comes from, and `note` anything else worth knowing.

A collection with a mistake, such as an unknown color, is refused with a list of all its mistakes.
`checkCollection(file)` returns that list without drawing. A property, device or value that this version does not know
is ignored with an `UNKNOWN_COLLECTION_PART` warning, so that later versions can add to the format.

### 9.1 Sizes

A length is a number or fraction with `in` or `mm`: `"32 mm"`, `"0.5 in"` or `"1 3/8 in"`. `ribbon` has:

| Property | Meaning | Default | Allowed |
| --- | --- | --- | --- |
| `width` | Width of a ribbon | `1 3/8 in` | 0.4 to 3 inches |
| `height` | Height of a ribbon | `3/8 in` | 0.15 to 1.5 inches |
| `gap` | Space between ribbons in a row | `1/48 in` | 0 to 0.5 inches |
| `evenWidth` | The one width that a wearer can choose for every ribbon | none | 0.4 to 3 inches |

The branch of the rack decides the size of every ribbon on it, whichever country gave the award. A ribbon with
a `width` of its own keeps it only on the racks of its own collection.

Some countries let the wearer have all ribbons at one width. The country's file says which with `evenWidth`, and the rack
asks for it with `wd:even`. Every ribbon on the rack, foreign ones too, then has that width, and its stripes keep their
proportions. In a branch without an `evenWidth`, `wd:even` does nothing and gives a warning.

Rows are placed one above the other. Rows that overlap cannot be described yet.

### 9.2 Devices

A device's code is the collection's `id`, a hyphen and then only letters `a-z`. In a rack it is written like the
devices in 5.2: `ex-crowns2@l` is two silver crowns at the left quarter.

| Property | Meaning |
| --- | --- |
| `name` | What it is. Required |
| `height` | Its height as worn, a length from 0.05 to 1.5 inches. Required |
| `box` | `[width, height]` of the area its paths are drawn in, starting at 0,0. It sets the proportions. Required |
| `layers` | One to 10 paths, from back to front. Each has a `path`, in the commands of an SVG path, and can have a `fill` color. One without a `fill` is drawn in the material, with an outline. Required |
| `materials` | List of the material letters it comes in. The first is the default. Without it, every layer needs a `fill` |
| `count` | `true` if a count draws that many |
| `stack` | Where it goes on a ribbon with another device: `above` or `below` it in a column, or centered `behind` it or in `front` of it. Without `stack` it goes beside it |
| `source`, `note` | As for ribbons |

A device with `stack` shares the place of the device written before it, or of the next one if it comes first. Devices
that are built into an award come before those that the rack adds. Any number can share one place: with a bar that goes
`above`, `num:3.ex-crown.ex-bar3` is a 3 and, next to it, a crown under three bars. The bars are in the order written,
from the nearest to the farthest. If it has a position such as `@l`, it only joins a device with the same one. With no
other device to join, it is drawn as any other, and more of them form a column on it. A column that is higher
than the ribbon is drawn smaller. Devices that only lie behind or in front of another keep their size.

Give `stack` to the device that joins others, and leave it out of the one that is joined. `behind` and `front` put
everything at the same center, so they suit a device that is worn once: two bars `behind` the swords would hide each
other. To wear bars side by side with swords on top of them, give the swords `"stack": "front"` and the bars none:
`ex-swords.ex-bar3` has the swords on the middle of the three. To wear the bars over one another, give them `above` or `below`.

A code cannot equal another one with a material letter, such as `ex-crowns` beside a silver `ex-crown`.

### 9.3 Rows

`rows` of a branch can have:

| Property | Meaning | Default |
| --- | --- | --- |
| `length` | Usual number of ribbons in a row, from 1 to 10. A program that writes racks starts with it as `rw` | `3` |
| `short` | Where a short row goes when ribbons are put in rows: `top` or `bottom` | `top` |
| `shift` | How far each main row sits to the viewer's right of the row below it, up to 0.5 inches, such as `"2 mm"`. A minus sign moves the upper rows to the left instead | none |
| `edge` | `left` or `right`, as the viewer sees it: the side where full main rows line up, whatever the widths of their ribbons | none: rows are centered |
| `lapel` | Most ribbons in each of the upper rows, from the top, in a rack with `ra:tr`. `[2]` is a top row of two, and `[1, 2]` a row of one above a row of two | none |

`length` never changes how a rack is drawn: one without `rw` has rows of 3 in every branch. Rows are aligned
first and then shifted. The right breast is not shifted.

With an `edge`, that side of the rack is a straight line, slanted if there is a `shift`:

- Rows of `rw` ribbons are lined up on that side and then shifted. With `ra:tr`, so are the rows beside the lapel if
  the `edge` is `right`.
- A short row that `ra` centers goes under the center of the row above it, without a shift. One that is above all of the
  lined up rows goes over the center of the row below it.
- A short row that `ra` puts on the side of the `edge` is treated as a full row. On the other side, it is lined up there with
  the row above or below it, and shifted.
- If no row is lined up, the ones with the most ribbons are.

The right breast has no `edge`.

Whether the lapel is in the way depends on the wearer and the jacket, so the rack says it, with `ra:tr`, and `lapel`
says what the branch does about it. It counts whenever ribbons are put in rows: by an encoder, when a rack is put in
order, or when a row is longer than `rw`. The rows below those in the list have `rw` ribbons. As few rows as possible
are used, and all are full except at the end that `short` names. In a branch with `"lapel": [1, 2]`, ten ribbons are in
rows of 1, 2, 3, 3 and 1 if the short row is at the bottom. Rows written by hand are drawn as they are.

### 9.4 Order of precedence

`precedence` of a branch lists ribbon codes from the highest award to the lowest:

```
["ex-merit-1", "ex-flying", ["ex-merit", "ex-navy-merit"], "*"]
```

- A list inside it holds awards of equal rank, which keep the order they were written in.
- A second code that is not listed ranks with the ribbon it stands for. One that is listed has a rank of its own,
  so other awards can come between two classes of one award.
- `"*"` stands for every award that is not listed, such as those of other countries. Without it they come last.

`rightBreast` lists the codes that the branch wears on the right breast, such as the unit awards of the US Army.

`groups` lists awards that are not all worn together, such as the grades of an order. Each has a `name`, its `awards`
from the highest to the lowest, and `most`, the number of different ones that are worn, which is `1` if left out:

```
[{"name": "Medal of Merit", "awards": ["ex-merit-1", "ex-merit"], "most": 1}]
```

A rack or a list with more than that gives a `GROUP_LIMIT` warning that names the lower ones. They are still drawn,
because only the wearer knows whether one was left in by mistake. A second code counts as the ribbon it stands for,
unless the group lists it. Awards in no group have no such limit.

Putting a rack in order:

1. moves the awards in `rightBreast` from the main rows to the right breast. If that would leave no main rows, they
   stay, with a `DISPLAY` warning;
2. sorts the main rows and the right breast, each on its own;
3. fills rows of `rw` again, with the short row where the branch wears it. Rows written by hand are not kept.

If the branch has no `precedence`, the rack stays as written, with a `NO_PRECEDENCE` warning.

There are three ways to use it:

- `encode({ branch, awards })` writes a rack from a list of awards (see 9.5).
- `arrange(rack, { collections })` puts a rack that was already read in order.
- `render(text, { arrange: true })` does the same each time the rack is drawn, so that the picture follows the
  current list and not the one of the day it was written.

By default a rack is drawn as written, and an award that comes after a lower one gives an `OUT_OF_ORDER` warning.
Awards that are not listed never do.

### 9.5 From a list of awards to a rack

An encoder takes what someone has earned, in any order, and writes the finished rack:

```js
encode({
  branch: 'us-army',
  awards: ['army-ndsm', 'army-ph', { ribbon: 'army-bsm', devices: ['olcb1', 'vd'] }, 'army-puc', 'army-gcm'],
});
// rack/v1;br:us-army;ut:service;rw:3;ra:c;army-bsm~olcb1.vd|army-ph,army-gcm,army-ndsm;army-puc
```

An award is text as in a rack, such as `"army-bsm~olcb1.vd"`, or a `ribbon` and its `devices`. `header` sets the
other fields, such as `{ ut: 'dress', ra: 'tr' }`. Without an `rw` there, rows have the branch's usual `length`.
`{ ra: 'tr' }` leaves room for the lapel, as the branch does it (see 9.3).
The options are `collections`, `registry` and `onWarning`. `render` takes the same list in place of a text.

The encoder knows no country. Everything comes from the branch's entry in its collection, so a new military needs
only its file. Every award in the list is in the rack:

| The list has | Result |
| --- | --- |
| Awards of equal rank | They keep the order given |
| An award that `precedence` does not list, such as a foreign one, or stripes | Placed at `"*"`, or last without it |
| A code that no collection has | Placed the same way, with an `UNKNOWN_RIBBON` warning. It is drawn as a gray bar |
| The same award twice, by one code or by two codes for one award | Both are kept, with a `DUPLICATE_AWARD` warning |
| More awards of a group than are worn together (see 9.4) | All are kept, with a `GROUP_LIMIT` warning |
| A branch without `precedence` | The order given, in full rows, with a `NO_PRECEDENCE` warning |
| More awards than fit in 10,000 characters, which is several hundred | A `TOO_LONG` error, and no rack |
| Text that is not one award, or a header value that is not allowed | The error or warning that a rack gives (see 7) |
| No awards | An `EMPTY_ROW_BLOCK` error |

## 10. Examples

Army, with a unit award on the right breast:

```
rack/v1;br:us-army;ut:service;rw:3;tx:grille;army-bsm~olcb1.vd|army-ph,army-msm,army-arcom~olcb2|army-gcm~kntb2,army-ndsm,army-gwots;army-puc~@f:gold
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
- **Q6.** What are `od`, `mid` and `mbr` for? No built-in ribbon lists them.
  Three or more medal bars run off the ribbon, so `mbr` also needs a design.
