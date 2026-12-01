# Third-party notices

## The three typefaces — SIL Open Font License 1.1

`public/fonts` holds the three typefaces of the interface, in their variable
form (the Latin and the Latin Extended subsets):

- **Instrument Sans** reads the page — the body text.
- **Sora** names it — the headings.
- **Newsreader** leans in italic for the emphasised words inside a heading.

None of the three carries a hanzi, so Chinese is drawn in the platform's own
Chinese face.

- Project: Instrument Sans — https://github.com/Instrument/instrument-sans
- License: SIL Open Font License 1.1 — https://scripts.sil.org/OFL
- Copyright: the Instrument Sans Project Authors
- Project: Sora — https://github.com/sora-xor/sora-font
- License: SIL Open Font License 1.1 — https://scripts.sil.org/OFL
- Copyright: the Sora Project Authors
- Project: Newsreader — https://github.com/productiontype/Newsreader
- License: SIL Open Font License 1.1 — https://scripts.sil.org/OFL
- Copyright: the Newsreader Project Authors
- The license text ships next to the fonts in `public/fonts/OFL.txt`

The copy is served by the app itself, so the interface does not wait on a
third party to draw itself.

## The draw.io web app — Apache-2.0

`public/drawio` holds the draw.io web app. It is downloaded as it is by
`scripts/fetch-drawio.mjs`, pinned in `scripts/drawio-version.json` and
checked against its SHA-256.

- Project: draw.io — https://github.com/jgraph/drawio
- License: Apache License 2.0 — https://www.apache.org/licenses/LICENSE-2.0
- Copyright: JGraph Ltd.

The copy is served by the app itself, so the editor comes from the app's own
origin and no third party has to be reachable.

## The example assets — Apache-2.0

`public/examples` holds the pictures and the example files of the homepage's
start cases, and `src/constants/exampleDiagrams.ts` holds the drawings those
cases open. Both come from next-ai-draw-io, which saved a drawing for each
of its own start cases; the drawings are used as they are.

- Project: next-ai-draw-io — https://github.com/DayuanJiang/next-ai-draw-io
- License: Apache License 2.0 — https://www.apache.org/licenses/LICENSE-2.0
- Copyright: the next-ai-draw-io contributors

## The short cell format

`src/lib/drawio/compactCells.ts` lets the model write a draw.io cell in a
short form: a shape as one self-closing cell with its position and size, an
edge as one cell with its ends, and the fixed parts of the XML filled in
here. The approach follows next-ai-draw-io (Apache-2.0, see above); the
implementation in this repository is its own.
