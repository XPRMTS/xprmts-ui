import { definePiece } from "../../core/index.ts";
import { motionSwitchMarkup } from "./markup.ts";

/**
 * First in `<head>`, before any stylesheet: puts the visitor's stored choice on the page before the first frame, so a page that
 * was held still never moves for a moment (`still` or `moving` on the html element, and the choice in `data-xpui-motion-switch`).
 * The key is the module's `STORAGE_KEY`, and a test holds the two together.
 */
export const HEAD = `(function(h){var c;try{c=localStorage.getItem("xpui.motion")}catch(e){}if(c!=="still"&&c!=="moving")c="device";h.setAttribute("data-xpui-motion-switch",c);if(c!=="device")h.classList.add(c)})(document.documentElement)`;

export const piece = definePiece({
  name: "motion-switch",
  title: "Motion switch",
  version: "1.0.0",
  linkVersion: 1,
  files: { css: "motion-switch.css", module: "motion-switch.ts" },
  uses: ["switch"],
  head: HEAD,
  params: [],
  markup: (root) => motionSwitchMarkup(root),
});
