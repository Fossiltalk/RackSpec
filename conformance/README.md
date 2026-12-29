# Conformance tests

Test cases for a program that reads RackSpec, in any language. A reader that passes them agrees with
the [specification](../SPEC.md). `tests/conformance.test.ts` runs them against this one.

## parse.json

Each case has `text` and what reading it gives. Ribbon codes need no registry here.

- `error`: the error code the text must give, or
- `rack`: the parsed rack, `canonical`: the same rack written back, and `warnings`: the warning codes
  in any order (none if left out). An unknown device type gives its warning when the rack is drawn, not here.

In `rack`, a property with no value is left out:

| Property | Meaning |
| --- | --- |
| `header` | Every known field, with defaults filled in. `rw` and `sp` are numbers |
| `leftRows`, `rightRows` | The main and right-breast rows. Each row is a list of ribbons |
| `ref` | `{ kind: "slug", id }` for a ribbon code, or `{ kind: "inline", stripes }` |
| `stripes` | `color` to draw, `width`, and the name as written: `palette` without its `$`, or `unknownColor` |
| `decorations` | `{ kind: "flag", key, value }` for a frame, or `{ kind: "device", typeCode, material, count, param, pos }` |
| `unknown`, `unknownFields`, `unknownBlocks` | Text that this version does not know, kept to be written back |

`canonical` always writes `br`, `ut`, `rw` and `ra`. It writes `dm`, `sp`, `tx` and `wd` only when they are not the
default. The known fields come first, in the order `br`, `ut`, `dm`, `rw`, `ra`, `sp`, `tx`, `wd`, then the unknown ones.

## layout.json

For readers that also draw. Each case has `text` and `ribbons`, in the order written, at 96 pixels per
inch and measured from the top left corner of the rack:

- `box`: x, y, width and height, including the frame
- `devices`: the type and center x of each device, from left to right, measured from the ribbon's left edge.
  The type includes its material letter, if the text has one

Positions can differ by half a pixel. Ribbons are written as stripes, so no registry is needed.
Cases whose branch starts with `ex-` need the example collection in section 9 of the specification.

## Changing a case

Write what the specification says, not what a reader does. If the two differ, one of them is wrong.
