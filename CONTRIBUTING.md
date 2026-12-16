# Contributing to XPRMTS UI

Thanks for helping out. If you’re curious how a component works, start with the [slider](src/pieces/slider/). You can see it in the [line print example](examples/line-print.html).

## Run it locally

You need Node 24 or newer.

```
npm ci
npm test
```

Here’s what the other commands do.

| Command | What it does |
| --- | --- |
| `npm run build` | Builds every piece into `dist/` |
| `npm run typecheck` | Type-checks the whole repo |
| `npm run lint:style` | Checks the house style |
| `npm run check` | Typecheck, style lint and tests together |
| `npm run verify -- <folder> <manifest.json>` | Checks that a folder of copied files matches what the build made |

Run `npm run check` before you open a pull request.

## What a piece looks like

Each component lives in its own folder under [src/pieces](src/pieces/). The build picks it up from `piece.ts`.

- `piece.ts`: the definition, with its name, version, parameters and presets.
- `<name>.css` and `<name>.ts`: the files that people copy. The CSS is plain; the script has no framework.
- `markup.ts`: the HTML the piece writes (some pieces have more helper files beside it).
- `demo.ts`: how the piece shows itself on the site. It is never part of what gets copied.
- `place.ts`: where the piece fits on a site page (its least width and so on). A site helper; it is never shipped.
- `<name>.test.ts`: its tests.
- `note.md`: what it is, what it does with reduced motion, and what it does without JavaScript.

For a smaller example, take a look at the [badge](src/pieces/badge/).

## Propose a new piece

Open a [piece request](https://github.com/XPRMTS/xprmts-ui/issues/new/choose) first. Show us where you’d use it. A sketch or a link helps. Let’s talk it through before you spend a weekend building it.

## Fix a bug

1. Open a "Bug report" issue with the piece, its version (it is in the piece's `piece.ts`), your browser and system, and the steps.
2. Send a small pull request that fixes it and adds a test that fails without the fix.

One bug per pull request keeps review quick.

## The quality bar

- `npm run check` passes: types, style lint and tests.
- A bug fix comes with a test that would have caught it.
- It works with the keyboard and a screen reader, and keeps its meaning without a mouse.
- Reduced motion is respected: the piece still does its job and drops the travel. Endless animation stops.
- No new dependencies without asking first. The library ships plain CSS and plain TypeScript on purpose.
- Visual changes come with a screenshot, before and after.

## Licence of your contribution

By sending a contribution you agree that it is released under the repository's MIT licence (see `LICENSE`), the same as the rest of the code. There is no contributor agreement to sign.

## Gallery examples

Some examples, like the [tear-off ticket](https://ui.xprmts.com/tear-off-ticket), come as standalone HTML. If you find a bug in one, include the gallery link in your report.

## Contact

Email hello@xprmts.com with questions. For security issues, follow [the security policy](SECURITY.md).
