import type { Demo } from "../../core/demo.ts";
import type { mount } from "./picture-viewer.ts";

export const demo: Demo<ReturnType<typeof mount>> = {
  answer: { none: "Nothing is sent: a picture is only looked at." },
  play: { none: "Opening a picture would cover the page." },
  connect: `// in a <script type="module">, so that it runs after the viewer's own script
const viewer = XPUI.pictureViewer.mount(document.querySelector(".xpui-picture-viewer"));

// it tells as a picture opens, as it goes on to another, and as it closes. The first picture is 0
viewer.root.addEventListener("xpui-picture-viewer-show", ({ detail }) => {
  if (detail.open) countView(detail.at); // your own work
});`,
  rest() {},
};
