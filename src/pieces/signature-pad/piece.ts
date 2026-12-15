import { definePiece, html } from "../../core/index.ts";
import { needsAttention } from "../../core/signs.ts";

export const piece = definePiece({
  name: "signature-pad",
  title: "Signature pad",
  version: "1.0.0",
  linkVersion: 1,
  files: { css: "signature-pad.css", module: "signature-pad.ts" },
  params: [],
  markup: (root) => html`<div ${root}>
    <input class="xpui-signature-pad__name" id="xpui-signature-name" name="signature-name" type="text" autocomplete="name" autocapitalize="words" spellcheck="false" placeholder="Sign or type your name" aria-describedby="xpui-signature-wrong" required>
    <canvas class="xpui-signature-pad__dry" aria-hidden="true"></canvas>
    <canvas class="xpui-signature-pad__wet" aria-hidden="true"></canvas>
    <label class="xpui-signature-pad__label" for="xpui-signature-name">Signature</label>
    <div class="xpui-signature-pad__line"><span class="xpui-signature-pad__slice" aria-hidden="true"></span><span class="xpui-signature-pad__hint" aria-hidden="true">Sign or type your name</span></div>
    <p class="xpui-signature-pad__wrong">${needsAttention()}<span id="xpui-signature-wrong"></span></p>
    <div class="xpui-signature-pad__actions">
      <button type="button" class="xpui-signature-pad__clear"><span>Clear</span></button>
      <button type="button" class="xpui-signature-pad__undo"><span>Undo</span></button>
    </div>
    <input type="hidden" class="xpui-signature-pad__sent" name="signature" disabled>
    <span class="xpui-signature-pad__file" data-xpui-look="library" data-xpui-ground="light" hidden></span>
  </div>`,
});
