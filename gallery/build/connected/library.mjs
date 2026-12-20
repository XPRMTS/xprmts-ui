import { pageInput } from '../../js/page-inputs.js';

const escape = (text) => text.replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;');

export function library(rows) {
  const entries = [...rows].sort((a, b) => a.name.localeCompare(b.name, 'en'));
  const links = entries.map((row) => {
    const { id, name, event, group } = row;
    const json = encodeURIComponent(JSON.stringify(pageInput(row).sample, null, 2) + '\n');
    return `    <li>
      <a class="try" href="./${id}/index.html"><strong>${escape(name)}</strong><small>${escape(group)}</small></a>
      <code>${event}</code>
      <a class="file" href="data:application/json;charset=utf-8,${json}" download="${id}.json">JSON<span aria-hidden="true">↓</span><span class="sr"> for ${escape(name)}</span></a>
    </li>`;
  });
  return `<!doctype html>
<html lang="en">
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>Offline starters · XPRMTS UI</title>
<style>
  :root {
    color-scheme: light dark;
    --accent: light-dark(#5932c1,#b6a3ff);
    --muted: light-dark(#56555d,#adadb7);
    --line: color-mix(in srgb, CanvasText 15%, transparent);
    --paper: light-dark(#fcfcfe,#0d0d0f);
    background: var(--paper);
    font: 16px/1.5 system-ui;
  }
  body {max-width: 48rem; margin: clamp(1.75rem,6vw,5rem) auto; padding: 0 clamp(16px,4vw,32px)}
  b,a {color: var(--accent)}
  h1 {font-size: clamp(2rem,7vw,3.75rem); line-height: 1.05; letter-spacing: -.06em; margin: .28em 0}
  p,small,output,code {color: var(--muted)}
  p {max-width: 55ch; margin: 0 0 1rem}
  .search {position: sticky; top: 0; z-index: 1; padding: 12px 0; background: var(--paper)}
  input,.file {border-radius: 12px; border: 1px solid var(--line); background: transparent; font: inherit}
  input {width: 100%; box-sizing: border-box; padding: 12px 16px; color: inherit}
  ul {list-style: none; padding: 0; margin: 10px 0}
  li {display: flex; align-items: center; gap: 14px; border-top: 1px solid var(--line)}
  li[hidden] {display: none}
  .try {flex: 1; padding: 14px 0; color: inherit; overflow-wrap: anywhere}
  li a {text-decoration: none}
  small {display: block}
  .file {display: grid; grid-auto-flow: column; gap: 6px; align-items: center; padding: 0 12px; min-height: 44px; font-size: .875rem}
  :focus-visible {outline: 2px solid var(--accent); outline-offset: 3px; border-radius: 8px}
  .sr {position: absolute; width: 1px; height: 1px; overflow: hidden; clip-path: inset(50%)}
  @media (max-width: 42rem) {code {display: none}}
  @media (hover: hover) {.try:hover {color: var(--accent)} .file:hover {background: var(--accent); color: var(--paper)}}
  @media (prefers-reduced-motion: no-preference) {li a {transition: color 160ms ease-out, background-color 160ms ease-out}}
</style>
<main>
  <b>XPRMTS UI</b>
  <h1>Offline starters</h1>
  <p>Download a JSON template and edit it. Open the example and choose <strong>Open JSON</strong> to try your file.</p>
  <a href="./editable-data-grid/index.html">Try editing inventory →</a>
  <div class="search"><input type="search" aria-label="Find a starter" placeholder="Find a starter"></div>
  <output aria-live="polite">${entries.length} starters</output>
  <ul>
${links.join('\n')}
  </ul>
</main>
<script>
  const input = document.querySelector('input')
  const rows = [...document.querySelectorAll('li')].map(row => ({
    row, text: row.textContent.toLowerCase() + ' ' + row.querySelector('a').getAttribute('href')
  }))
  function filter() {
    const terms = input.value.trim().toLowerCase().split(/\\s+/)
    let count = 0
    for (const {row, text} of rows) {
      row.hidden = !terms.every(term => text.includes(term))
      if (!row.hidden) count++
    }
    document.querySelector('output').textContent = count === 1 ? '1 starter' : count ? count + ' starters' : 'No matches. Try a shorter search.'
  }
  input.addEventListener('input', filter)
  window.addEventListener('pageshow', filter)
</script>
</html>
`;
}
