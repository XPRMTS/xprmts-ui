# Contributing to XPRMTS UI

XPRMTS UI is a small UI library: plain CSS, framework-free TypeScript, and one parameter list per piece. This repository is the free core, under the MIT licence, apart from the third-party files listed in `THIRD-PARTY.md`. Thank you for wanting to help.

## Run it locally

You need Node 24 or newer.

```
npm ci
npm test
```

The rest of the commands:

| Command | What it does |
| --- | --- |
| `npm run build` | Builds every piece into `dist/` |
| `npm run typecheck` | Type-checks the whole repo |
| `npm run lint:style` | Checks the house style |
| `npm run check` | Typecheck, style lint and tests together |
| `npm run verify -- <folder> <manifest.json>` | Checks that a folder of copied files matches what the build made |

Run `npm run check` before you open a pull request.

## What a piece looks like

Each piece is a folder, `src/pieces/<name>/`. A typical one holds:

- `piece.ts`: the definition, with its name, version, parameters and presets.
- `<name>.css` and `<name>.ts`: the files that people copy. The CSS is plain; the script has no framework.
- `markup.ts`: the HTML the piece writes (some pieces have more helper files beside it).
- `demo.ts`: how the piece shows itself on the site. It is never part of what gets copied.
- `place.ts`: where the piece fits on a site page (its least width and so on). A site helper; it is never shipped.
- `<name>.test.ts`: its tests.
- `note.md`: what it is, what it does with reduced motion, and what it does without JavaScript.

Look at `src/pieces/badge/` for a small one.

## Propose a new piece

Open a "Piece request" issue first. Say what the piece is, where you would use it, and link some references. Please do not send a pull request for a new piece before we have talked: a new piece has to fit the rest of the library, and we would hate for you to spend a weekend on one we cannot take.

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

## Pro pieces

Some pieces are paid (XPRMTS UI Pro). They live in a separate private repository, so they are not here and we do not take outside contributions for them.

## Contact

Questions about licences, Pro or anything else: hello@xprmts.com. To report a security problem, read `SECURITY.md` first.
