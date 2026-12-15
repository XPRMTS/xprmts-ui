import { attributes, html, type Html } from "../../core/index.ts";
import { rollingMarkup } from "../rolling-number/markup.ts";
import { statusDrawing } from "../status-light/markup.ts";
import { LIGHTS, saidOf, trendOf, wordsOf, type ReadoutState } from "./live-readout.ts";

export interface Readout {
  readonly label: string;
  readonly number: string;
  readonly unit?: string;
  /** How it changed, in words: "+12 in the last minute". The sign it begins with turns the arrow. */
  readonly change?: string;
  /** Whether numbers come in. With "stopped" or "trouble", `change` says since when. */
  readonly state?: ReadoutState;
  /** In front of the small number that runs on while the large one is held. */
  readonly now?: string;
  /** The name of the button that holds the number, for a screen reader. */
  readonly hold?: string;
}

const arrow = html`<svg class="xpui-live-readout__arrow" viewBox="0 0 16 16"><path d="M2.5 8h10.5M9 4l4 4-4 4"/></svg>`;

/** What a screen reader hears. The figures beside it are only to be seen, or it would hear all of it twice. The button is there with the script. */
export const readoutInside = ({ label, number, unit = "", change = "", state = "live", now = "Now", hold = `Hold ${label} still` }: Readout): Html => {
  const says = wordsOf(change, state);
  const after = unit ? html` <span class="xpui-live-readout__unit">${unit}</span>` : "";
  return html`<span class="xpui-live-readout__words" aria-hidden="true"><span class="xpui-live-readout__top">${statusDrawing({ state: LIGHTS[state], className: "xpui-live-readout__light" })}<span class="xpui-live-readout__label">${label}</span></span><span class="xpui-live-readout__line" data-xpui-trend="${trendOf(change)}">${arrow}<span class="xpui-live-readout__says"><span class="xpui-live-readout__change">${says}</span><span class="xpui-live-readout__now">${now} <span class="xpui-live-readout__running">${rollingMarkup(number)}</span>${unit ? ` ${unit}` : ""}</span></span></span></span><span class="xpui-live-readout__reading"><button ${attributes({ class: "xpui-live-readout__hold", type: "button", "aria-pressed": "false", "aria-label": hold, hidden: "" })}></button><span class="xpui-live-readout__value" aria-hidden="true"><span class="xpui-live-readout__number">${rollingMarkup(number)}</span>${after}</span></span><span class="xpui-live-readout__said" role="status">${saidOf(label, number, unit, says)}</span>`;
};
