# Use your data

On a component page with **Try your data**, choose **Open JSON** to preview a file.
**Save with data** makes one offline HTML file with your records.
**Starter ZIP** gives you a small web app with example records. Use **Save JSON** to replace data.json with your own input.

## Try inventory

From a checkout with Node.js 24 or later, run these commands.

```sh
npm ci
npm run connect -- editable-data-grid
cd dist/editable-data-grid-starter
python3 -m http.server 8000 --bind 127.0.0.1
```

Any static web server works. Open [the local page](http://127.0.0.1:8000/).
Change the first quantity to 6 and press **Update**. The total changes to 10.
Look for the two named rows in the event output. Your app decides when to persist them.

Replace data.json with these records and select **Reload**.

```json
{"items":[{"name":"Etching","copies":0},{"name":"Screen print","copies":8}]}
```

The first row shows zero. The total is eight.
Try a negative quantity. The last working view stays visible. Fix the number and press **Retry**.

## Save inventory changes

Stop the static server. From the extracted grid folder, run `node inventory.mjs`.
Open the address it prints. Select **Update** and then **Save to file**. Reload to verify the new quantity.
The local server writes only to data.json. Keep a copy if you need the original.

Open the same address in two tabs. Save a change in the first tab. Try saving from the second.
The server checks the version sent by each tab. It rejects an older version with HTTP 412.
Copy the pending edits from the event output before you reload.

Run one process on your own machine. A shared deployment needs authentication, authorization and transactional storage.

## Connect your endpoint

Change `./data.json` in index.html to a route on your server. Return JSON in the same format, up to 64 KiB.
Use HTTP 204 for no records. The loader cancels stale requests and keeps the previous result on errors.
Edit `onChange` in connect.js to send changes to your app. Call `disconnect()` before removing the page.
Keep API keys on your server. Check permissions and validate writes there.

The JavaScript file named after the component contains its styles. The starter adds a separate validator and event listener.
For an existing app that handles requests, copy the component file and use the configuration script on its gallery page.

## Try another example

Run `npm run connect -- --list` from the repository root to list supported IDs and events.
Use `npm run connect -- savings-target` to plan deposits in cents.
Use `npm run connect -- stream-chart` to compare ticket sales.
An optional second argument selects a new output folder. Existing folders stay intact.

For [picture examples, sounds and controls](gallery.md), use their documented inputs and events.
The HTML download is a self-contained demo. Some examples use built-in content that you change in the [source](sources.md).

## Build a chart from the repository

The catalogue lists every example. Each entry has a category and an optional TypeScript source folder.
[This short script](../scripts/catalogue-data.mjs) groups those entries into two series. It reads the catalogue each time you run it.

Start in the repository root. These commands create a new starter and replace its sample ticket sales with the library breakdown.

```sh
npm run connect -- single-split-bar
node scripts/catalogue-data.mjs > dist/single-split-bar-starter/data.json
cd dist/single-split-bar-starter
python3 -m http.server 8000 --bind 127.0.0.1
```

Open [the chart](http://127.0.0.1:8000/). Focus the category slider. Press Home for the library total.
Press Right to select the first category. Check the label and total in the event output.
