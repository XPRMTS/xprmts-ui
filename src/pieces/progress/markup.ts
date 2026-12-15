import { attributes, html, type Html } from "../../core/index.ts";
import { percentOf } from "./progress.ts";

export interface Progress {
  /** What is under way, in your words: "Uploading photos". It is also what a screen reader calls it. */
  readonly label: string;
  /** How much is done, from 0 to 1. Leave it out where that is not known. */
  readonly share?: number | null;
  /** What stands in place of the number at the end, and while nothing is known. */
  readonly done?: string;
  readonly working?: string;
}

/** The words, the browser's own `progress`, and the drawing over it. */
export const progressInside = ({ label, share = null, done = "Done", working = "Working" }: Progress): Html => {
  const known = share !== null;
  const value = known ? Math.min(1, Math.max(0, share)) : 0;
  const mode = !known ? "unknown" : value >= 1 ? "done" : "known";
  const native = attributes({ class: "xpui-progress__native", max: "100", ...(known && { value: String(Math.round(value * 100)) }) });
  return html`<label class="xpui-progress__field" data-xpui-mode="${mode}"><span class="xpui-progress__words"><span class="xpui-progress__label">${label}</span><span class="xpui-progress__number" aria-hidden="true"><span class="xpui-progress__percent">${percentOf(value)}</span><span class="xpui-progress__working">${working}</span><span class="xpui-progress__done">${done}</span></span></span><span class="xpui-progress__bar"><progress ${native}></progress><span class="xpui-progress__drawing" style="--xpui-progress-at: ${Number(value.toFixed(4))}" aria-hidden="true"><span class="xpui-progress__track"><span class="xpui-progress__lead"></span><span class="xpui-progress__body"></span><span class="xpui-progress__blade"></span></span></span></span></label><span class="xpui-progress__said" role="status"></span>`;
};
