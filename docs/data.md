# Use your data

[Try the examples in your browser](https://ui.xprmts.com/docs-data). No setup required.

In the [inventory example](https://ui.xprmts.com/docs-data?piece=editable-data-grid), change Poster to 6 copies and press **Update**. The total changes to 10. Use **Save JSON** to keep the counts. On a phone, open **Edit JSON** first.

To try your own file, choose **Open JSON**. You can also edit the sample and choose **Apply data**. Save your changes before you leave the page.

See the [example guide](example-guide.md) for local controls, file inputs and demos that need a service.

On a component page with **Try your data**, choose **Open JSON** to preview a file.
**Save with data** makes one offline HTML file with your records.
**Starter ZIP** gives you a small web app with example records. Use **Save JSON** to replace data.json with your own input.

## Open a starter offline

For a single example, choose **Starter ZIP** in the editor.

[Download all 183 starters](https://github.com/XPRMTS/xprmts-ui/releases/download/v0.2.0/xprmts-ui-starters.zip) (19 MB) to use the whole collection offline.

Extract the ZIP. Keep the files together and open index.html in a desktop browser.
Choose **Open JSON** and select a file up to 64 KiB. Use data.json as a template.
The sample loads each time you open the page. Select **Reset** to return to it.
Choose the file again after editing it. A rejected file leaves the last working view in place.

## Build the offline collection

Use Node.js 24 or later. From the repository root, run these commands.

```sh
npm ci
npm run connect -- --offline
```

Open dist/offline/index.html. Search by component, category or event.
Choose **JSON** to save a template. Select the component name to open its starter.
You can move the whole folder to another computer. It runs without Node.js or an internet connection.
To keep edits, build the next copy in a new folder with `npm run connect -- --offline my-starters`.

## Try inventory

From a checkout with Node.js 24 or later, run these commands.

```sh
npm ci
npm run connect -- editable-data-grid
cd dist/editable-data-grid-starter
```

Open index.html. Change Poster to 6 and select **Update**. The total becomes 10.
Select **Save edits as JSON**. Open the saved file in the same page to verify the change.
Your original file stays unchanged.

## Read from a server

From the same folder, start a local server.

```sh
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

## Show daily activity from a Git checkout

Generate a calendar using commits reachable from HEAD. Run these commands in the library checkout.

```sh
npm run connect -- activity-calendar
node dist/activity-calendar-starter/git-activity.mjs . 90 > dist/activity-calendar-starter/activity.json
cp dist/activity-calendar-starter/activity.json dist/activity-calendar-starter/data.json
cd dist/activity-calendar-starter
python3 -m http.server 8000 --bind 127.0.0.1
```

Open [the calendar](http://127.0.0.1:8000/). Select **Peak** to find the earliest day with the most commits in that month.
Use the arrows to inspect adjacent days and weeks. Page Up and Page Down change months.

Replace the dot with a local repository path. The script groups committer timestamps by UTC date, including merge commits.
The range ends today in UTC. Supply a final date after the day count to reproduce a historical window.
A shallow checkout includes only its available history. Fetch full history before using zero to infer inactivity.
The script outputs daily totals only. Review the counts before sharing them.

For a different dataset, provide a start date, a unit label up to 16 characters and 1–1,096 consecutive daily counts.

```json
{"start":"2024-02-28","unit":"Visits","counts":[4,null,0,7]}
```

Each count is an integer from 0 to 9,999,999. February 29 has no report. March 1 has a confirmed zero.
The calendar opens on the last date. Monthly totals include only reported dates.
Listen for `activityday` and use `event.detail.isoDate`, `count` and `unit`. Missing counts stay null.

## Import service incidents

```sh
npm run connect -- uptime-history
cd dist/uptime-history-starter
```

The included README has a complete incident log. Save it as incidents.json and run the importer.

```sh
node incidents.mjs incidents.json > history.json
```

The importer merges overlapping intervals and splits them at UTC midnight.
Include only fully monitored dates in `reported`. An unreported date stays unknown even if an outage overlaps it.
The example produces these records. You can also supply this format directly.

```json
{"start":"2024-02-28","services":[{"name":"Playback","minutes":[10,25,null,0]}]}
```

Use 1–3 distinct service names up to 24 characters. Start on a UTC date.
Supply the same 1–31 days per service. Use whole minutes down from 0 to 1440.
Zero means online all day. A null day has no report and contributes no minutes to the uptime calculation.

Back up data.json, replace it with history.json and serve the folder locally.
Playback shows 35 minutes down in three reported days, or 99.19% uptime.
Select **Next incident** twice. February 29 shows 25 minutes down.
Use the left and right arrows to preview. Press Enter to pin a day or Escape to release it.
Listen for `uptimeselect` to read `service`, `isoDate`, `day` (starting at 1) and `minutes`.
The built-in undated demo omits `isoDate`.

## Replace a proof

Run `npm run connect -- red-pen-notes`. Open the generated folder and replace data.json with this example.

```json
{
  "input": {
    "title": "The listening room",
    "parts": ["Doors open at ", " on ", ". Bring ", "."],
    "edits": [
      ["6", "7", "Time"],
      ["Saturdy", "Saturday", "Spelling"],
      ["ticket", "your ticket", "Clarity"]
    ]
  }
}
```

Serve the folder locally. Select **Apply edit**. The sentence now starts with “Doors open at 7”.
The `proofchange` event gives you the text, remaining count and decisions. Undo restores the previous decision.
Use `component.configure({input})` to load a new draft in your own page.
Each call starts a new review. Save any decisions you want to keep first.

Use the generated data.json for the exact fields each example accepts. Check README.md for units and limits.
Some layouts have fixed sizes. Red-pen notes takes three edits. Paper order takes three symbols and nine hourly quotes per symbol.
Video chapters uses three start times in seconds. Choose a local file each time you open the page.
The JSON and saved HTML contain the chapter names and times. The video stays on your device.

## Save an event locally

For the [service examples](example-guide.md#connect-an-application-service), try a choice before wiring up a backend.
Use Node.js 24 or later. From the repository root, run each command in order.

```sh
npm run connect -- --service settings-page
cd dist/settings-page-service
node service.mjs
```

Open the address printed by the server. Turn on **Weekly report**, then press **Save changes**.
Check that **Next record** shows `"report": true`. Select **Save locally** and reload.
**Weekly report** stays on. Settings page, Notification settings and Cookie notice restore the saved choices with `configure({ preferences })`.
The other examples display the last record beside a fresh demo. They never replay an action on load.

Try two tabs. Save in one and submit a different record from the other.
The server returns HTTP 409. Review the last save before you submit again.
For a failed response, retry the same pending record. Its request ID prevents duplicate writes.

Stop the server with Ctrl+C. Run only one server per folder. Archive records.json before the history reaches 200 entries.
Use `npm run connect -- --service --list` to find another example.

Each folder includes client.js, service.mjs and contract.mjs. The contract lists the fields allowed in records.json.
The client discards all other fields. The server rejects extra fields and reads the saved version before each write.
Keep this server on your machine. Use fictional examples. The server has no user accounts or authentication.

For a shared app, replace the local routes with your own authorized handlers.
Treat the event as a request. Check the provider response before you display success.
For example, a payment receipt in the demo records the checkout step. It cannot authorize a charge.
