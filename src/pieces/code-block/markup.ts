import { html, type Html } from "../../core/index.ts";
import { copyInside } from "../copy-button/markup.ts";

// Only quoted text and a few keywords get ink. Every part still goes through the HTML escaper.
const tokens = /("(?:\\.|[^"\\\n])*"|'(?:\\.|[^'\\\n])*'|`[^`\n]*`|\b(?:const|let|function|number|string|return|if|for|in|do|done|printf)\b)/;

export function codeBlockMarkup(root: Html, language: string, source: string): Html {
  const numbers = source.split(/\r\n?|\n/).map((_, i) => i + 1).join("\n");
  const code = source.split(tokens).map((part, i) => {
    if (i % 2 === 0) return part;
    const ink = /^["'`]/.test(part) ? "string" : "keyword";
    return html`<span class="xpui-code-block__${ink}">${part}</span>`;
  });
  const copy = copyInside({ text: "", only: true, label: `Copy ${language} code` });
  return html`<figure ${root}>
  <figcaption class="xpui-code-block__head">${language}<span class="xpui-code-block__copy">${copy}</span></figcaption>
  <div class="xpui-code-block__listing" dir="ltr">
    <span class="xpui-code-block__margin" aria-hidden="true" data-xpui-lines="${numbers}"></span>
    <pre class="xpui-code-block__scroll" tabindex="0" role="region" aria-label="${language} code"><code class="xpui-code-block__ink xpui-copy-button__text">${code}</code></pre>
  </div>
</figure>`;
}
