import { html, type Html } from "../../core/index.ts";

export interface WaitingMarkup {
  /** What it is waiting for, in the words the page uses: "Checking access". Without words it is only the line, and says "Loading" to a screen reader. */
  readonly say?: string;
  /** What it says once the wait is longer than usual. Left empty, it never says anything more. */
  readonly late?: string;
}

/** The inside of the piece: the words, the line under them, and the one line that a screen reader hears, and only once the wait is long enough to be seen. */
export const waitingInside = ({ say = "Checking access", late = "Taking longer than usual" }: WaitingMarkup = {}): Html =>
  html`${say === "" ? "" : html`<span class="xpui-waiting-indicator__words" aria-hidden="true"><span class="xpui-waiting-indicator__first">${say}</span>${late === "" ? "" : html`<span class="xpui-waiting-indicator__late">${late}</span>`}</span>`}<span class="xpui-waiting-indicator__track" aria-hidden="true"><span class="xpui-waiting-indicator__blade"></span></span><span class="xpui-waiting-indicator__said" role="status"></span>`;
