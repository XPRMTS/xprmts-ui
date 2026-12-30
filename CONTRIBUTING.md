# Contributing to XPRMTS UI

[Find a component](docs/sources.md) you use or browse the [open issues](https://github.com/XPRMTS/xprmts-ui/issues).

## Run it locally

Use Node.js 24 or later. From the repository root, build the Globe example.

```sh
npm ci
npm run build
npm run source -- globe
npm run gallery -- globe
```

Open `dist/gallery/globe.html`. After editing [globe.js](gallery/js/tools/globe.js), rerun the last command and refresh the page. See the [gallery guide](gallery/README.md) for examples that share a drawing engine, artwork or sound.

For TypeScript components, `npm run build` reports the raw and gzipped size of each file. In `dist/<name>/manifest.json`, check `needs` for shared stylesheets and `uses` for nested components whose stylesheets you also need. Choose either the module or the classic script when calculating page weight.

TypeScript 7 checks types. The style checker imports the TypeScript 6 parser as `typescript-ast` for its syntax tree API. Both are development tools.

## What a piece looks like

The build discovers each folder in [src/pieces](src/pieces/) that contains a `piece.ts`. See [Badge](src/pieces/badge/) for a small example or [Slider](src/pieces/slider/) for pointer and keyboard handling.

| File | Purpose |
| --- | --- |
| `piece.ts` | Name, version, parameters and presets |
| `<name>.css` and `<name>.ts` | Styles and runtime behavior |
| `markup.ts` | HTML helpers, when the markup needs a separate file |
| `demo.ts` and `place.ts` | Preview interactions and layout constraints, excluded from the download |
| `<name>.test.ts` | Component tests |
| `note.md` | Usage, reduced motion and behavior without JavaScript |

## Before opening a pull request

- For a new component, [open a request](https://github.com/XPRMTS/xprmts-ui/issues/new/choose) with a use case and a sketch or link. Discuss any new dependencies there. Keep runtime code independent of frameworks.
- For a bug, [file a report](https://github.com/XPRMTS/xprmts-ui/issues/new/choose) with the component, version or download date, browser, operating system and steps to reproduce. Keep each pull request to one bug and add a test that fails without the fix.
- If you change a catalogue entry or move a linked definition, run `npm run sources` and include the updated index and lookup data.
- Run `npm run check` for types, style, source links and unit tests. Follow the [browser checks](gallery/README.md#browser-checks) to test the full gallery. Check the CI results on the pull request.
- Test keyboard and screen reader access. With reduced motion enabled, keep every action available and stop looping animations.
- Include before and after screenshots for visual changes.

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
For controls, document the settings, events and built-in sample content. Exercise the control with custom inputs.
Check the [JSON starter](docs/data.md) from a clean folder before marking the integration ready.
