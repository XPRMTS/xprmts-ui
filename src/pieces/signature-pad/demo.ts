import type { Demo } from "../../core/demo.ts";
import type { mount } from "./signature-pad.ts";

export const demo: Demo<ReturnType<typeof mount>> = {
  answer: { none: "The form takes the signature directly." },
  async play(pad, { wait }) {
    pad.sign("A. Sample");
    await wait(2600);
    pad.sign("");
    await wait(700);
  },
  connect: `// In a module script after the pad's script
const pad = XPUI.signaturePad.mount(document.querySelector(".xpui-signature-pad"));

pad.root.addEventListener("xpui-signature-pad-change", ({ detail }) => {
  if (detail.signed) preview(pad.toSVG()); // your own work
});`,
  rest: (pad) => pad.sign(""),
};
