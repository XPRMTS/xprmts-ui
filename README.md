# XPRMTS UI

Created by [TETRA (@TetraXP)](https://github.com/TetraXP).

UI components in plain CSS and TypeScript. Each component includes its markup, styles, behavior and tests. Use the built files on any HTML page.

[Browse components](src/pieces/) · [Contribute](CONTRIBUTING.md) · [Report a bug](https://github.com/XPRMTS/xprmts-ui/issues/new/choose)

## Try a component

Use Node.js 24 or later. Run these commands in the repository root.

```sh
npm ci
npm run build
npm run --silent example -- toggle-button > example.html
```

Open `example.html` and press **Bold**. The button changes color. Press it again to reset it.

Replace `toggle-button` with any folder name in [src/pieces](src/pieces/). The command prints the HTML, including the stylesheet and script links.

| Try | What it does |
| --- | --- |
| [Text Reveal](src/pieces/text-reveal/note.md) | Reveal text as it enters the page |
| [Cursor Caption](src/pieces/cursor-caption/note.md) | Keep a caption close to the pointer |
| [Film Grain](src/pieces/film-grain/note.md) | Add texture to a page or an image |
| [Picture Frame](src/pieces/picture-frame/note.md) | Frame an image |
| [Date Range Picker](src/pieces/date-range-picker/note.md) | Select a start and end date |

## Use it in a project

Copy the generated HTML into your page. Keep the linked folders under `dist/`, including `fonts` and `tokens`. Adjust the paths if you move them.

The classic script mounts the component automatically. Each component folder also contains an ES module. See its `note.md` for controls and events.

## Add a component

Add a folder under `src/pieces/`. Follow the [component guide](CONTRIBUTING.md#what-a-piece-looks-like). The build discovers each `piece.ts` automatically.

```sh
npm run check
npm run build
```

## Licence

[MIT](LICENSE). See [third-party notices](THIRD-PARTY.md) for the icons and fonts.
