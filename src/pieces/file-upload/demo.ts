import type { Demo } from "../../core/demo.ts";
import type { mount } from "./file-upload.ts";

type Upload = ReturnType<typeof mount>;

/** Nothing plays by itself: a file that appeared without anyone choosing it would look like a fault. */
export const demo: Demo<Upload> = {
  answer: { none: "It tells the page the list as it stands, and the function the page gives it says how far each file has got." },
  play: { none: "It moves only when someone chooses, drops, stops or removes a file." },
  connect: `// in a <script type="module">, so that it runs after the field's own script
const upload = XPUI.fileUpload.mount(document.querySelector(".xpui-file-upload"));

// your own work: send one file, and say how far it has got. Never call progress with a guess
upload.send(async (file, { progress, signal }) => {
  const request = new XMLHttpRequest();
  request.open("POST", "/upload");
  request.upload.onprogress = ({ loaded, total }) => progress(loaded / total);
  signal.addEventListener("abort", () => request.abort());
  await new Promise((done, failed) => {
    request.onload = () => (request.status < 300 ? done() : failed(new Error("The server said no")));
    request.onerror = () => failed(new Error("The connection was lost"));
    request.send(file);
  });
});

upload.root.addEventListener("xpui-file-upload-change", ({ detail }) => {
  showList(detail.files); // your own work: each has name, size and state ("sending", "done", "failed", "stopped")
});`,
  rest: (upload) => upload.clear(),
};
