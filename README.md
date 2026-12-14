# <img src="docs/xprmts-ui.png?v=iris" width="28" height="28" alt=""> XPRMTS UI

I’m [TETRA (@TetraXP)](https://github.com/TetraXP). I make art and music. I built this library for the sites they live on.

**Plain CSS and TypeScript.** Take one component or the whole set. Tune the corners, spacing, motion speed and accent color in one place.

<a href="https://ui.xprmts.com/">
<picture>
  <source media="(prefers-color-scheme: dark)" srcset="docs/preview-dark.jpg?v=iris">
  <img src="docs/preview-light.jpg?v=iris" width="100%" alt="XPRMTS UI controls above a framed print of A Hollow World, the SVG icon set and a film grain preview.">
</picture>
</a>

## Documentation

[Try the components](https://ui.xprmts.com/) · [Installation](https://ui.xprmts.com/#/docs/installation) · [Theming](https://ui.xprmts.com/#/docs/theming) · [Source](src/pieces/)

- [Picture Frame](src/pieces/picture-frame/note.md) keeps the whole print in view, even when the frame changes shape.
- [Icon Set](src/pieces/icon-set/note.md) lets you use individual SVG icons without loading an icon font.
- [Film Grain](src/pieces/film-grain/note.md) adds texture to one image or the whole page.
- [Text Reveal](src/pieces/text-reveal/note.md) controls how a line of type comes into view.

## Try it locally

Use Node.js 24 or later. Run these commands from the repository root.

```sh
npm ci
npm run build
npm run --silent example -- toggle-button --page > example.html
```

Open `example.html` and press **Bold**. Press it again to turn it off. To try another component, replace `toggle-button` with its folder name.

For a snippet to paste into your site, run `npm run --silent example -- toggle-button`. Keep the linked files under `dist/`, including fonts and tokens. The classic script starts the component automatically. You can also import the ES module.

## Contributing

[Add a component](CONTRIBUTING.md#what-a-piece-looks-like) or [report a bug](https://github.com/XPRMTS/xprmts-ui/issues/new/choose). The build discovers each new `piece.ts` under `src/pieces/`.

## License

The code is available under the [MIT license](LICENSE). See the [third-party notices](THIRD-PARTY.md) for fonts and icons.
