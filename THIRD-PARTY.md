# Third-party notices

Work by others that ships inside this library. The typefaces and their licenses are in [docs/credits.md](docs/credits.md).

## Phosphor Icons

The icons in `src/icons/drawings.ts` are the path data of Phosphor Bold, from `@phosphor-icons/core` 2.1.1
(https://github.com/phosphor-icons/core). Which glyph each of our icons is: `src/icons/sources.ts`. The package is not a dependency:
the paths were copied from its `assets/bold/` files.

```
MIT License

Copyright (c) 2023 Phosphor Icons

Permission is hereby granted, free of charge, to any person obtaining a copy
of this software and associated documentation files (the "Software"), to deal
in the Software without restriction, including without limitation the rights
to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
copies of the Software, and to permit persons to whom the Software is
furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in all
copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE
SOFTWARE.
```

## Fonts

Four typefaces ship in `src/fonts/`, each under the SIL Open Font License 1.1. The full licence text of each sits next to
its font file and is copied into `dist/fonts/` with it. Who made them and where the files come from: [docs/credits.md](docs/credits.md).

| Face | Licence | Licence text |
| --- | --- | --- |
| Big Shoulders Stencil | SIL OFL 1.1 | `src/fonts/big-shoulders-stencil-OFL.txt` |
| League Gothic | SIL OFL 1.1 | `src/fonts/league-gothic-OFL.txt` |
| Inter | SIL OFL 1.1 | `src/fonts/inter-OFL.txt` |
| JetBrains Mono | SIL OFL 1.1 | `src/fonts/jetbrains-mono-OFL.txt` |

## Gallery examples

The [QR encoder](gallery/js/gallery-codes.js) includes code from [uqr](https://github.com/unjs/uqr) 0.1.3.
Its MIT notice for Project Nayuki and Anthony Fu is in the source and the QR downloads.

The [globe coastline](gallery/js/globe-land.js) comes from [Natural Earth land polygons](https://github.com/nvkelso/natural-earth-vector/blob/master/geojson/ne_110m_land.geojson).
The [conversion script](gallery/build/globe-land.mjs) reads the 110m GeoJSON file.
