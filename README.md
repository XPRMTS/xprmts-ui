# <img src="docs/xprmts-ui-iris.png" width="28" height="28" alt=""> XPRMTS UI

TypeScript and CSS components by [TETRA](https://github.com/TetraXP). Browse the [gallery](https://ui.xprmts.com/) or go straight to the [source index](docs/sources.md). Each entry links a working example to the files behind it.

<a href="https://ui.xprmts.com/blocks?set=edition">
<picture>
  <source media="(prefers-reduced-motion: no-preference)" srcset="docs/blocks.webp">
  <img src="docs/blocks.jpg" width="100%" alt="Print release in Blocks. Change the paper, reveal the edition, then take the page apart to see its three components.">
</picture>
</a>

In [Print release](https://ui.xprmts.com/blocks?set=edition), change the paper and reveal the edition. **Take apart** shows the three components on the page. Use **Edit page** to move them around or **Save HTML** to keep a local copy.

## Run one example

From the repository root with Node.js 24 or later, build [Lit word](https://ui.xprmts.com/lit-word).

```sh
npm ci
npm run build
npm run source -- lit-word
npm run gallery -- lit-word
```

Open `dist/gallery/lit-word.html`. Press **Next word** and watch the event below the example. Edit [the behavior](gallery/js/tools/lit-word.js) or [the CSS](gallery/css/tools/lit-word.css), then repeat the last command.

To use it on another page, copy `dist/gallery/lit-word.js` beside the HTML file and add these two lines.

```html
<script src="./lit-word.js" defer></script>
<xpui-lit-word></xpui-lit-word>
```

Keep the license notices with the code. The local build uses sample artwork. See [credits](docs/credits.md) for asset sources.

## Work with the library

- **Components** · [Install a component](https://ui.xprmts.com/docs-installation) or inspect the [slider source and tests](src/pieces/slider/).
- **Data and events** · [Use your own data](docs/data.md) or [connect three elements in a feedback board](gallery/README.md#connect-a-feedback-board).
- **Offline use** · [Build the collection](docs/data.md#build-the-offline-collection) or [download a release](https://github.com/XPRMTS/xprmts-ui/releases/latest).

Run `npm run check` for types, style, source links and unit tests. See [browser checks](gallery/README.md#browser-checks) for the full gallery.

[Contributing](CONTRIBUTING.md) · [Releases](CHANGELOG.md) · [MIT license](LICENSE)
