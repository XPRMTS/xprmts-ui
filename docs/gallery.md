# Get one example

Use Node.js 24 or later from the repository root. These commands fetch the live gallery without installing dependencies.

1. Find a component by name, category, use case or event.

   ```sh
   node scripts/gallery.ts search seat
   ```

2. Inspect its usage, keyboard controls, download link and any documented events.

   ```sh
   node scripts/gallery.ts info seat-map
   ```

3. Save the standalone example in the current directory.

   ```sh
   node scripts/gallery.ts get seat-map
   ```

Open `seat-map.html` in a browser. Disconnect from the network and select two seats to test the total.
The script checks the file against the SHA-256 digest in [components.json](https://ui.xprmts.com/components.json).
It stops if the file already exists. Rename your edited copy before downloading again.

Each HTML example has its own styles and script. Keep the license notices when you reuse the code.
Replace the sample artwork and data with your own.
If `source` has a link, you can also [build from TypeScript](https://ui.xprmts.com/docs-installation).

For an example with a backend, try [connecting a chat](https://ui.xprmts.com/docs-agents).
The demo uses a local responder. Keep any provider keys on your server.

## Add a component to an existing page

If `info` lists an `element`, save its JavaScript file in your page directory.
In the gallery, choose **Download JS** and **Copy snippet**. From a checkout, run this command instead.

```sh
node scripts/gallery.ts add seat-map
```

Put the file beside your HTML. Load the script once. Each map keeps its own selection.

```html
<script src="./seat-map.js" defer></script>

<xpui-seat-map id="matinee" data-group="2"></xpui-seat-map>
<xpui-seat-map id="evening" data-group="3"></xpui-seat-map>
<output id="selection">Pick seats for the evening show</output>

<script>
  const map = document.getElementById('evening');
  map.addEventListener('seatchange', ({ detail }) => {
    const { seats, total } = detail;
    document.getElementById('selection').textContent =
      seats.length ? seats.join(', ') + ' · $' + total : 'Pick seats for the evening show';
  });
</script>
```

Try **Find a trio**. The evening map updates the output. The matinee stays unchanged.
The map uses sample prices. It does not reserve seats.

The element reads its data attributes when it connects. Call `configure` after the script loads to reset it with new data.

```js
await customElements.whenDefined('xpui-seat-map');
document.getElementById('evening').configure({ taken: ['C2', 'C3'], group: 2 });
```

Use the last example in a browser module. Each component includes its styles inside a shadow root.
Set `color-scheme: dark` on a dark container. Keep the license notice in the file.
The [event inspector](https://ui.xprmts.com/docs-events?piece=seat-map) shows what each interaction sends to your page.
