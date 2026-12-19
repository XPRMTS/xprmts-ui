# Try components together

Run this command from the repository root with Node.js 24 or later. It needs no dependencies.

```sh
node scripts/gallery.ts demo stream-chart preview-rail success-sound button
```

Open the new folder’s `index.html`. Disconnect from the network. Advance the chart one week and open **periodchange**.
Check the label and total. Choose a picture and open **printchange**. Play the sound to check **cueplay**.

The command fetches the [gallery index](https://ui.xprmts.com/components.json) and checks every file against its SHA-256 digest.
Each run creates a separate folder. It loads JS components in your page and standalone HTML examples in frames.

To use a local gallery export, run the command from the extracted folder with `--offline` before `demo`.
The folder must contain `components.json`, `elements/` and `examples/`. The command skips all network requests in this mode.

## Find a component

For editable files in this checkout, open the [source index](sources.md) or run the local lookup.

```sh
npm run source -- globe
```

The lookup accepts a component ID, display name or gallery URL. It prints the files and build command.
The hosted gallery’s `source` field identifies TypeScript pieces. The local index also covers the JavaScript examples and Daylight.

### Search the hosted gallery

Search by name, category, task or event. Add `js` for a reusable JavaScript file or `typescript` for a source folder.

```sh
node scripts/gallery.ts search chart js
node scripts/gallery.ts search picker typescript
node scripts/gallery.ts info stream-chart
```

Use `get` for a complete page. Use `add` to put a JS component on an existing page.
Both commands preserve existing files.

For a single ID, the CLI requests only that component’s metadata. See the [Wet ink record](https://ui.xprmts.com/components/wet-ink.json).
Search, aliases and multi-component demos use the full index. Offline mode reads the local index.
The gallery can also save an HTML file with your settings and an event log. Select **Save example** under the code.

```sh
node scripts/gallery.ts get button
node scripts/gallery.ts add stream-chart
```

Open `button.html` in a browser. If `info` lists a source link, you can also [build from TypeScript](https://ui.xprmts.com/docs-installation).
Keep the license notices. Replace example artwork and data with your own.

## Add a component to an existing page

Save `stream-chart.js` beside your page. Load it once. Paste this where the chart belongs.

```html
<script src="./stream-chart.js" defer></script>
<xpui-stream-chart id="orders"></xpui-stream-chart>
<output id="total">Choose a day</output>

<script type="module">
  await customElements.whenDefined('xpui-stream-chart')
  const chart = document.getElementById('orders')
  chart.configure({
    data: {
      title: 'Tickets by day',
      labels: ['Thu', 'Fri', 'Sat', 'Sun'],
      unit: 'tickets',
      series: [
        { name: 'Online', values: [14, 22, 12, 17] },
        { name: 'Door', values: [6, 9, 11, 8] }
      ]
    }
  })
  chart.addEventListener('periodchange', ({ detail }) => {
    document.getElementById('total').textContent = detail.label + ' · ' + detail.total + ' tickets'
  })
</script>
```

Focus **Compare periods**. Press Home, then Right. The output should read **Fri · 31 tickets**.
Use the [event inspector](https://ui.xprmts.com/docs-events?piece=stream-chart) to see the full data.

For another instance, repeat the tag with a different ID. Each instance has its own settings.
Changing a component setting resets the view. Theme changes preserve the selection.
Options passed to `configure` override matching attributes until the next call.
The component keeps its styles in a shadow root. Set `color-scheme: dark` on a dark container.

### Stop listening to a chart

Say you want to keep one week’s total on screen while you look at the next week.
Use the same function when you add and remove the listener.

Save this as a new HTML file next to `stream-chart.js`. This example uses the sample print orders.

```html
<script src="./stream-chart.js" defer></script>
<xpui-stream-chart id="orders"></xpui-stream-chart>
<output id="reading">Choose a week</output>
<button id="stop" type="button">Stop listening</button>
<script>
  const chart = document.getElementById('orders')
  const reading = document.getElementById('reading')
  const stopButton = document.getElementById('stop')

  function showWeek({ detail }) {
    reading.textContent = detail.label + ' · ' + detail.total + ' ' + detail.unit
  }

  chart.addEventListener('periodchange', showWeek)
  stopButton.addEventListener('click', () => {
    chart.removeEventListener('periodchange', showWeek)
    stopButton.disabled = true
    stopButton.textContent = 'Stopped'
  })
</script>
```

Choose **Next period**. The output reads **Week 10 · 38 prints**.
Choose **Stop listening**, then **Next period** again. The chart moves to week 11. The output stays at 38 prints.

## Test an interaction

Run this example to try a setting and check its result.

```sh
node scripts/gallery.ts demo joining-drops forecast-card
```

Open the generated page. Under Joining drops, select **Try Material → Ember**.
Press **Add drop**. Open **joiningdropschange**. Check that `count` is 4 and `style` is `Ember`.
Select **Restore default** to clear the old result and return to the starting material.

## Connect your own data

Open [Market screen in Composer](https://ui.xprmts.com/compose?items=market-screen).
Select **Arrange**, then **Page data**. Change `TST` to your own symbol and select **Apply data**.
Try **Save JSON** to keep your settings. Use **Save HTML** to keep the working page offline.
The HTML file contains all applied values. Links omit local JSON. Leave private data out of files you share.


- Check `info` for an example, settings and event names. The available options depend on the component.
- For Preview rail, give `configure` a `pictures` array. Each entry needs `src`, `title` and `alt`. Use your own image paths.
- For Success sound, call `play()` from a button press. Check `event.detail.started` on `cueplay`. The browser can block playback.
- For Streaming text, send the `agenttext` event from the `info` example after registration.
- For [Chat](https://ui.xprmts.com/docs-agents), connect your backend to `agentrequest`. The demo responds locally. Keep provider keys on your server.

## Frameworks

Serve `stream-chart.js` from your public folder. Load it once with `<script src="/stream-chart.js" defer></script>`.
In a client-rendered React 19 app, use `onperiodchange={event => setTotal(event.detail.total)}`.

For a server-rendered Next.js page, load `<Script src="/stream-chart.js" />` from `next/script` in your layout.
Attach the listener after hydration. This client component also removes the listener when you leave the page.

```jsx
'use client'
import { useEffect, useRef, useState } from 'react'

export default function Orders() {
  const chart = useRef(null)
  const [reading, setReading] = useState('')
  useEffect(() => {
    const node = chart.current
    const update = ({ detail }) => setReading(detail.label + ' · ' + detail.total + ' ' + detail.unit)
    node.addEventListener('periodchange', update)
    return () => node.removeEventListener('periodchange', update)
  }, [])
  return <>
    <xpui-stream-chart ref={chart} />
    <output>{reading}</output>
  </>
}
```

In Vue, set the template compiler’s `isCustomElement` option to `tag => tag.startsWith('xpui-')`.
Listen with `@periodchange="total = $event.detail.total"`.

In Svelte 5, use a dynamic element if your page can render before the script arrives.
In our mobile WebKit test, the static tag stayed empty when the script loaded late.

```svelte
<script>
  const tag = 'xpui-stream-chart'
  let total = $state(0)
</script>

<svelte:element this={tag}
  onperiodchange={event => total = event.detail.total}></svelte:element>
<output>{total}</output>
```
