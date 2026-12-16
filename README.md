# <img src="docs/xprmts-ui-iris.png" width="28" height="28" alt=""> XPRMTS UI

I’m [TETRA](https://github.com/TetraXP). I make art and music. I built these components for the sites they live on.

It’s all plain CSS and TypeScript. Take one component or a few. Set the corners, spacing, speed and color once for all of them.

**[Try the gallery](https://ui.xprmts.com/)** · [Latest](https://ui.xprmts.com/recent) · [Install](https://ui.xprmts.com/docs-installation) · [Theme](https://ui.xprmts.com/docs-theming)

<a href="https://ui.xprmts.com/">
<picture>
  <source media="(prefers-color-scheme: dark)" srcset="docs/picks-dark.jpg">
  <img src="docs/picks-light.jpg" width="100%" alt="The gallery with a halftone knot, a tear-off ticket for Passage and clocks for New York, London and Tokyo.">
</picture>
</a>

## Try these

- **[Print dots](https://ui.xprmts.com/print-dots)** — Spin the knot, flip the ink and paper, then save the angle you like as an SVG.
- **[Tear-off ticket](https://ui.xprmts.com/tear-off-ticket)** — Pull the stub a little and let go. Now pull until the arrow turns into a check.
- **[Film strip](https://ui.xprmts.com/film-strip-with-color-barcode)** — Open a video and tap a stripe of color to jump to the frame it came from.
- **[Turning page](https://ui.xprmts.com/turning-page)** — Drag the page across a print. Change your mind halfway through and pull it back.

Want to take one apart? Hit **Download HTML** on any of those pages. The file works offline.

## Make a line print

[![Three prints made from ellipses. Orbit in violet, Bloom in orange and Fold in green.](docs/line-prints.png)](examples/line-print.html)

Each print starts with one ellipse. The [segmented switch](src/pieces/segmented-switch/) changes its shape, color and rotation. The [slider](src/pieces/slider/) sets how many times to draw it.

You’ll need Node.js 24 or newer. If you already have the repo open, start at `npm ci`.

```sh
git clone https://github.com/XPRMTS/xprmts-ui.git
cd xprmts-ui
npm ci
npm run build
```

Open your local copy of [examples/line-print.html](examples/line-print.html) in a browser. Try **Bloom** with **60 lines**, then hit **Save SVG**.

Want to change the drawing? Replace the `Bloom` entry in `shapes` with this one. Reload and pick **Bloom** again.

```js
Bloom: { paper: "#16132c", ink: "#ffbb75", offset: 85, rx: 116, ry: 32, waves: 8, tilt: 24 },
```

Change `waves` from `8` to `3` and reload to see how the petals change.

## Use one component

Pick a folder in [src/pieces](src/pieces/). After the build, try this with the slider.

```sh
npm run --silent example -- slider --page > example.html
```

Keep `example.html` next to `dist/` and open it in a browser. Drag the handle, or focus it and use the arrow keys.

For just the markup and file links, leave off `--page`.

```sh
npm run --silent example -- slider
```

The classic script starts the component for you. Keep the linked files together, including the fonts and shared CSS. See [installation](https://ui.xprmts.com/docs-installation) for ES modules.

The gallery also has standalone HTML examples like the ticket. Only folders in [src/pieces](src/pieces/) work with the command above.

## Contributing

[Add a component](CONTRIBUTING.md#what-a-piece-looks-like) or [report a bug](https://github.com/XPRMTS/xprmts-ui/issues/new/choose).

## License

[MIT](LICENSE) · [Font and icon credits](THIRD-PARTY.md)
