# Contributing to XPRMTS UI

Choose a [first issue](https://github.com/XPRMTS/xprmts-ui/labels/good%20first%20issue) or [find a component](docs/sources.md) that you use. Start with one change you can show.

## Run it locally

Use Node.js 24 or later. Run these commands from the repository root.

```sh
npm ci
npm run build
npm run source -- globe
npm run gallery -- globe
```

Open `dist/gallery/globe.html`. Edit [globe.js](gallery/js/tools/globe.js) and run the last command again.

- For a TypeScript component, start with the [slider](src/pieces/slider/) and its tests.
- For a gallery example, see [how the gallery builds work](gallery/README.md).
- If you change a catalogue entry or move a linked definition, run `npm run sources`. Include the updated index in your pull request.

Run `npm run check` before you open a pull request. It checks types, style, source links and unit tests.
To run the browser checks, [build all the examples](gallery/README.md#browser-checks) first.

TypeScript 7 checks types. The style checker imports the TypeScript 6 parser as `typescript-ast` for its syntax tree API. Both are development tools.

For the optional coding assistant integration, see [setup and usage](docs/assistants.md).

## Component files

Each TypeScript piece lives in its own folder under [src/pieces](src/pieces/). The build picks it up from `piece.ts`.

- `piece.ts`: the definition, with its name, version, parameters and presets.
- `<name>.css` and `<name>.ts`: the files that people copy. The script runs without a framework.
- `markup.ts`: the HTML the piece writes (some pieces have more helper files beside it).
- `demo.ts`: how the piece shows itself on the site. It is never part of what gets copied.
- `place.ts`: where the piece fits on a site page (its least width and so on). It stays on the site.
- `<name>.test.ts`: its tests.
- `note.md`: what it is, what it does with reduced motion, and what it does without JavaScript.

For a smaller example, take a look at the [badge](src/pieces/badge/).

## Propose a new piece

Open a [piece request](https://github.com/XPRMTS/xprmts-ui/issues/new/choose) first. Show us where you’d use it. A sketch or a link helps. Let’s talk it through before you spend a weekend building it.

## Fix a bug

1. Open a [bug report](https://github.com/XPRMTS/xprmts-ui/issues/new/choose). Include the component, version or download date, browser, system and steps.
2. Send a small pull request that fixes it and adds a test that fails without the fix.

One bug per pull request keeps review quick.

## The quality bar

- Run both CI checks on the pull request.
- A bug fix comes with a test that would have caught it.
- It works with the keyboard and a screen reader, and keeps its meaning without a mouse.
- With reduced motion on, keep every action available and stop looping animations.
- Discuss new dependencies in the issue first. Keep runtime code independent of frameworks.
- Visual changes come with a screenshot, before and after.

## Licence of your contribution

By sending a contribution you agree that it is released under the repository's MIT licence (see `LICENSE`), the same as the rest of the code. There is no contributor agreement to sign.

## Contact

Email hello@xprmts.com with questions. For security issues, follow [the security policy](SECURITY.md).

## Prepare a release

Keep the release notes short. Say what changed and link to an example you like. Put setup steps and migration details in the docs.

1. Run the checks and [browser tests](gallery/README.md#browser-checks) from a clean checkout.
2. Save the [live catalogue](https://ui.xprmts.com/components.json) as `components.json` outside the checkout.
3. Run `node scripts/sources.mjs --compare /path/to/components.json` to check the source index.
4. Build a [demo](docs/gallery.md) that shows the change. Include the license and instructions in the ZIP.
5. Open the extracted demo offline on phone and desktop. Check the events and keyboard controls.
6. Update the [changelog](CHANGELOG.md). After CI passes on main, tag that revision.
7. Attach the demo ZIP to the release. Keep checksums and test logs local.
8. Download the published ZIP. Compare it with the original and repeat the offline test.

## Integration checks

Use a separate page and inputs different from the gallery defaults. Check the rendered result and the event payload.
For a data example, add a recipe, validation and a browser test. Include empty data, failure and a successful retry.
For controls, document the settings, events and any built-in sample content. A preset change tests only a preset.
Check the [JSON starter](docs/data.md) from a clean folder before marking the integration ready.
