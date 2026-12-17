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
