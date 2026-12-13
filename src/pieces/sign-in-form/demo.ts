import type { Demo, Scene } from "../../core/demo.ts";
import type { mount } from "./sign-in-form.ts";

type SignInForm = ReturnType<typeof mount>;

/** The sample knows nobody, so it waits. */
const WORK_MS = 1400;

const welcome: Scene<SignInForm> = async (form, { wait }) => {
  form.setWorking(true);
  await wait(WORK_MS);
  form.done();
};

const refuse: Scene<SignInForm> = async (form, { wait }) => {
  form.setWorking(true);
  await wait(WORK_MS);
  form.fail("Email or password is not right.");
};

export const demo: Demo<SignInForm> = {
  answer: { on: "submit", endings: { "Signed in": welcome, "Not right": refuse }, fails: "Not right" },
  play: { none: "It would say that someone has signed in, and nobody has." },
  connect: `// in a <script type="module">, so that it runs after the form's own script
const form = XPUI.signInForm.mount(document.querySelector(".xpui-sign-in-form"));
const status = document.querySelector("#status"); // <p id="status" role="status"></p>

// comes only when both fields are filled in
form.root.addEventListener("submit", async (event) => {
  event.preventDefault();
  form.setWorking(true);
  status.textContent = "";
  try {
    await signIn(event.target); // your own work: new FormData(event.target) has "email" and "password"
    form.done();
    status.textContent = "Signed in"; // for a screen reader
  } catch {
    form.fail("Email or password is not right."); // it stands under the password, and is read out
  }
});`,
  rest: (form) => form.reset(),
};
