import type { Demo, Stage } from "../../core/demo.ts";
import type { mount } from "./one-time-code.ts";

type Code = ReturnType<typeof mount>;

/** What a page that checks the code does, with a pretend answer. */
const checked = (how: "accept" | "reject") => async (code: Code, { wait }: Stage): Promise<void> => {
  // where nobody has typed the code, it arrives in three steps, as a slow hand would type it; then the page takes a while to ask
  if (code.code() === "") {
    for (const typed of ["48", "4829", "482913"]) {
      await wait(350);
      code.fill(typed);
    }
  }
  await wait(900);
  if (how === "accept") code.accept();
  else code.reject();
};

export const demo: Demo<Code> = {
  answer: {
    on: "xpui-one-time-code-complete",
    endings: { Accepted: checked("accept"), "Not right": checked("reject") },
    fails: "Not right",
  },
  // a code that lands place by place, and is right. It says nothing to a screen reader and moves no focus
  play: async (code, { wait }) => {
    await wait(900);
    code.fill("48");
    await wait(700);
    code.fill("482913"); // the other four land one after the other, as if they were pasted
    await wait(1500);
    code.accept(true);
    await wait(2200);
  },
  connect: `// in a <script type="module">, so that it runs after the field's own script
const field = XPUI.oneTimeCode.mount(document.querySelector(".xpui-one-time-code"));

// when the last place is filled, typed, pasted or filled in by the phone
field.root.addEventListener("xpui-one-time-code-complete", async ({ detail }) => {
  try {
    await verify(detail.code); // your own work
    field.accept();
  } catch {
    field.reject("That code is not right.");
  }
});`,
  rest: (code) => code.reset(),
};
