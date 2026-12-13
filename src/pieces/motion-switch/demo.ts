import type { Demo } from "../../core/demo.ts";
import type { mount } from "./motion-switch.ts";

export const demo: Demo<ReturnType<typeof mount>> = {
  answer: { none: "It stills the page and the site's other pieces, and says nothing to your own work except with an event." },
  play: { none: "Playing it would change a real setting of the visitor, which stays in the browser. It is never turned by itself." },
  connect: {
    none: "A video or a canvas of your own holds itself when the page's `document` hears `xpui-motion-switch`: `detail.still` says whether it should, `detail.choice` is `device`, `still` or `moving`.",
  },
  rest() {},
};
