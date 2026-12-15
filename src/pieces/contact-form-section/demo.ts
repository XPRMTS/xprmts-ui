import type { Demo } from "../../core/demo.ts";
import { SEND, type mount } from "./contact-form-section.ts";

export const demo: Demo<ReturnType<typeof mount>> = {
  answer: {
    on: SEND,
    endings: {
      Sent: (form, { wait }) => form.send(() => wait(1000)),
      "Not sent": (form, { wait }) => form.send(async () => {
        await wait(1000);
        throw new Error("Not sent");
      }),
    },
    fails: "Not sent",
  },
  play: { none: "Only someone who pressed Send should see the letter go." },
  connect: `// In a module after the form's script
const form = XPUI.contactFormSection.mount(document.querySelector(".xpui-contact-form-section"));

form.root.addEventListener("xpui-contact-form-section-send", () => {
  form.send(async (letter) => {
    await sendMessage(letter); // your own work, throw if it fails
  });
});`,
  rest: (form) => form.reset(),
};
