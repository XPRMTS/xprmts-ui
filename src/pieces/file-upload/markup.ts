import { attributes, html, type Html } from "../../core/index.ts";

export interface UploadWords {
  readonly label: string;
  /** The name the form sends the files under. */
  readonly name: string;
  /** As the browser's own `accept`: `image/*,.pdf`. */
  readonly accept?: string;
  readonly multiple?: boolean;
  /** Said under the label: what it takes. */
  readonly hint?: string;
  readonly lead?: string;
  readonly browse?: string;
  readonly id?: string;
}

const sign = html`<svg class="xpui-file-upload__sign" viewBox="0 0 24 24" aria-hidden="true"><path d="M12 15.6V4.4M7.8 8.4 12 4.2l4.2 4.2M4.6 14.6v2.6a2.2 2.2 0 0 0 2.2 2.2h10.4a2.2 2.2 0 0 0 2.2-2.2v-2.6"/></svg>`;
/** The library's own cross, as on a message. */
const cross = html`<svg viewBox="0 0 16 16" aria-hidden="true"><path d="M4 4l8 8M12 4l-8 8"/></svg>`;

/** The picture twice at one place: pale, as it waits, and in its colours, cut to what has come. */
const layer = (which: "pale" | "clear"): Html =>
  html`<span class="xpui-file-upload__layer xpui-file-upload__layer--${which}"><canvas class="xpui-file-upload__canvas" width="288" height="192"></canvas><span class="xpui-file-upload__kind"></span></span>`;

/**
 * One surface. At its top the real file field with the place to drop, large while nothing is there and one narrow line after
 * that, and under it a line for every file. The first item of the list is one to copy and stays out of sight. Without the
 * script the field is the browser's own, and the form sends what was chosen.
 */
export function uploadTag(
  root: Html,
  { label, name, accept = "", multiple = true, hint = "", lead = "Drop files here or", browse = "choose files", id = "xpui-file-upload" }: UploadWords,
  words: { readonly again: string; readonly remove: string } = { again: "Try again", remove: "Remove" },
): Html {
  const input = attributes({ class: "xpui-file-upload__input", type: "file", id, name, ...(accept && { accept }), ...(multiple && { multiple: "" }), "aria-describedby": `${id}-hint ${id}-wrong` });
  return html`<div ${root}><div class="xpui-file-upload__surface"><div class="xpui-file-upload__drop"><input ${input}><label class="xpui-file-upload__ask" for="${id}"><span class="xpui-file-upload__group">${sign}<span class="xpui-file-upload__words"><span class="xpui-file-upload__label">${label}</span><span class="xpui-file-upload__lead"><span class="xpui-file-upload__turn">${lead} <span class="xpui-file-upload__browse">${browse}</span></span></span><span class="xpui-file-upload__hint" id="${id}-hint">${hint}</span></span></span></label><p class="xpui-file-upload__wrong" id="${id}-wrong" role="alert"><span class="xpui-file-upload__turn"></span></p></div><ul class="xpui-file-upload__files"><li class="xpui-file-upload__item" hidden><div class="xpui-file-upload__row"><span class="xpui-file-upload__picture" aria-hidden="true">${layer("clear")}${layer("pale")}</span><span class="xpui-file-upload__text"><span class="xpui-file-upload__name"><span class="xpui-file-upload__head"></span><span class="xpui-file-upload__tail"></span></span><span class="xpui-file-upload__line"><span class="xpui-file-upload__is"></span><button class="xpui-file-upload__again" type="button" hidden>${words.again}</button></span></span><button class="xpui-file-upload__remove" type="button" aria-label="${words.remove}">${cross}</button></div></li></ul></div><p class="xpui-file-upload__said" role="status"></p></div>`;
}
