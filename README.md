# RackSpec

RackSpec describes a military ribbon rack as one line of text and draws it as an SVG.

```
rack/v1;br:us-army;army-bsm~olcb1.vd|army-ph,army-msm,army-arcom
```

This is a US Army rack with a Bronze Star Medal on top, with one bronze oak leaf cluster and a V device. The
row below has a Purple Heart, a Meritorious Service Medal and an Army Commendation Medal.

## Try it

- [Editor](https://fossiltalk.github.io/RackSpec/): type a rack and see it drawn
- [Designer](https://fossiltalk.github.io/RackSpec/designer.html): build a rack by clicking
- [Code list](https://fossiltalk.github.io/RackSpec/ribbons.html): every ribbon, device and color, with pictures

## Use it in code

```sh
npm install github:Fossiltalk/RackSpec
```

It builds itself when installed, which needs Node 22.18 or later.

```js
import { render } from 'rackspec';

const svg = render('rack/v1;br:us-army;army-bsm~olcb1,army-ph', {
  onWarning: (message, code) => console.log(code, message),
});
```

`render` throws a `RackSpecParseError` when the text cannot be read. Smaller problems, such as an
unknown ribbon code, go to `onWarning` and the rack is still drawn.

| Export | Use |
| --- | --- |
| `render(text, options)` | Text, or a list of awards as for `encode`, to SVG. Options: `scale` (pixels per inch, default 96), `collections` (other countries' ribbons), `registry` (single extra ribbons), `arrange` (sort first, default off), `onWarning` |
| `parse(text, options)` | Text to a rack object. Options: `collections`, `onWarning` |
| `serialize(rack)` | A rack object back to text |
| `encode({ branch, awards, header }, options)` | An unsorted list of awards to finished text, by the branch's rules. Options: `collections`, `registry`, `onWarning` |
| `arrange(rack, options)` | The same rack in its branch's order of precedence, in full rows, to save or draw. Options: `collections`, `registry`, `onWarning` |
| `renderLayout(rack, options)` | A rack object to SVG |
| `drawArtwork(ribbon, x, y, width, height)` | One ribbon's stripes, as SVG elements |
| `checkCollection(file)` | The mistakes in a collection file, as a list |
| `checkDesigns(file, official)` | How a collection differs from its [official designs](specifications/README.md), as a list |
| `US`, `ALL_RIBBONS`, `PALETTE` | The built-in collection, and its ribbons and colors |

### From a list of awards

Give `encode` a branch and what someone has earned, in any order. It sorts the awards, splits them into rows and
puts unit awards on the right breast, as the branch wears them:

```js
import { encode, render } from 'rackspec';

const text = encode({ branch: 'us-army', awards: ['army-ndsm', 'army-ph', 'army-bsm~olcb1.vd', 'army-puc'] });
```

No award is dropped: duplicates and unknown codes are kept, with a warning. [SPEC.md, section 9.5](SPEC.md#95-from-a-list-of-awards-to-a-rack)
lists every case. `render` draws a rack as it is written, or sorts it first with `{ arrange: true }`.

So far only the US Army has an order of precedence. Racks of other US branches stay as written, with a warning.
Without sorting, an award that comes after a lower one gives a warning too.

## Add another country or branch

The ribbons, colors and branches of a country live in one JSON file, a collection. The US one,
[collections/us.json](collections/us.json), is built in. To add another, write a file like it and load it:

```js
import { checkCollection, render } from 'rackspec';

checkCollection(file); // lists any mistakes
render('rack/v1;br:ex-navy;ex-merit', { collections: [file] });
```

[SPEC.md, section 9](SPEC.md#9-collections) has a short example to copy. A collection can set its own ribbon
size, add devices, and use slanted or repeating stripes.

To add a country to this repository, put its collection in `collections/` and its official designs in a
folder with the same name in `specifications/`. The tests then compare the two.
[specifications/README.md](specifications/README.md#adding-a-country) explains how.

[collections/pl.json](collections/pl.json) has the ribbons of the Polish Land Forces, for racks with `br:pl-army`.
It is not built in, so load it with `collections`.

## Documentation

- [SPEC.md](SPEC.md): the RackSpec v1 format
- [conformance/](conformance/README.md): test cases for a reader in any language
- [specifications/](specifications/README.md): the official ribbon designs that the drawings must match

## Development

```sh
npm ci              # installs and builds
npm test            # everything, in groups that run at the same time
npm test -- --project country-us     # one group: "shared", or a country
SKIP_COUNTRIES=us npm test           # turns countries off, and shows them as skipped
npm run typecheck
npx vitest run -u   # accept an intended change to the pictures in tests/gallery
```

The tests of each country file are a group of their own. A new file in `collections/` gets one automatically.

To run the site locally, run `npm run site`, then serve `docs/`. This puts the library and every file in `collections/`
where the pages find them, so a new country appears in the Designer, the editor and the code list by itself.
Pull requests must pass the tests before they can merge, and `main` deploys to the site.

To add a ribbon, follow [specifications/README.md](specifications/README.md#changing-a-file-here).

## License

[MIT](LICENSE)
