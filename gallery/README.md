# Build a gallery example

Use Node.js 24 or later. Run these commands from the root of the repository.

```sh
npm ci
npm run build
npm run source -- "Lit word"
npm run gallery -- lit-word
```

Open `dist/gallery/lit-word.html` in your browser. Choose **Next word** and check the event below the example.
Change the [styles](css/tools/lit-word.css) or [behavior](js/tools/lit-word.js). Run the last command again and refresh the page.

To use the component on another page, copy `dist/gallery/lit-word.js` next to that page.

```html
<script src="./lit-word.js" defer></script>
<xpui-lit-word></xpui-lit-word>
```

Keep the license notices with the code. Use your own images and data.
The build uses sample artwork, so some pictures differ from the online gallery.

## Where the code lives

The [source index](../docs/sources.md) links each live example to its files.
Use `npm run source --` followed by its name, ID or gallery URL to see the build command.

- [Tools](js/tools/) have individual scripts and [styles](css/tools/).
- [Charts](js/charts/views.js) share a drawing engine. Each view defines its data and interactions.
- [Sounds](js/cue-actions.js) pair an action with a [score](js/cues.js) or a [built-in sound](../src/behaviours/sound.ts).
- [Print tools](js/print-tools.js) use shared controls and [generated prints](build/free/print-edition.mjs).
- [Daylight](daylight/) combines multiple components in one HTML page.

The [TypeScript pieces](../src/pieces/) have a separate build. Try one with this command.

```sh
node scripts/example.ts command-menu --page > example.html
```

## Browser checks

Install Chrome or Chromium. If the browser is outside the default locations, set `CHROME_PATH` to its executable.
The full build uses a browser to draw the sample prints. Run these commands after `npm ci`.

```sh
npm run build
npm run gallery -- --all
npm run test:browser
```

The [browser test](../test/browser.mjs) opens every gallery build at 360 and 1280 pixels.
It checks for script errors, page overflow and unexpected network requests. It also exercises selected actions with touch and keyboard.

See [Connect components](../docs/gallery.md) for event listeners and framework examples.

## Connect a feedback board

[Try Product feedback](https://ui.xprmts.com/blocks?set=roadmap). Post an idea, vote for it and check how many days remain.

With Node.js 24 or later, run these commands from the repository root.

```sh
npm ci
npm run build
npm run gallery -- feedback-board feature-voting project-timeline
```

Open [examples/feedback.html](../examples/feedback.html) in your browser. Vote for **Preview a print on my wall** and **Save a proof as a PDF**. Together they fill all five build days.

To use the board on your own page, copy the three scripts from `dist/gallery/` next to your HTML file. Keep the elements inside the same section. You can change their order or use CSS Grid to arrange them.

```html
<section data-feature="roadmap" aria-label="Product feedback">
  <xpui-feedback-board></xpui-feedback-board>
  <xpui-feature-voting></xpui-feature-voting>
  <xpui-project-timeline></xpui-project-timeline>
</section>
<script src="./feedback-board.js" defer></script>
<script src="./feature-voting.js" defer></script>
<script src="./project-timeline.js" defer></script>
```

Each section has its own votes. **Save release brief** downloads the plan as text.
The demo keeps changes in memory until you close or reload the page. A shared voting service needs a backend.
