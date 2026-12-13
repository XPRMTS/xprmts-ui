import { html, type Html } from "../../core/index.ts";
import { switchMarkup } from "../switch/markup.ts";
import { WORDS } from "./words.ts";

/**
 * The inside of the piece: the library's own switch, off, in the words for a visitor who has chosen nothing. It has no name of
 * its own in a form, so a form around it sends nothing of it. Its module sets it as the page stands, and shows it.
 */
export const motionSwitchInside = (): Html =>
  switchMarkup({
    className: "xpui-motion-switch__switch",
    name: WORDS.name,
    words: { on: WORDS.on.device, off: WORDS.off.device },
  });

export const motionSwitchMarkup = (root: Html): Html => html`<div ${root}>
${motionSwitchInside()}
</div>`;
