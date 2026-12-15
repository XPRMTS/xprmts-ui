import type { Demo } from "../../core/demo.ts";
import type { mount } from "./private-balance.ts";

type PrivateBalance = ReturnType<typeof mount>;

export const demo: Demo<PrivateBalance> = {
  answer: { none: "It answers under the visitor's own hand, and the page has nothing to add." },
  /** It opens, stays long enough to be read, and closes. */
  async play(balance, { wait }) {
    balance.show();
    await wait(1500);
    balance.hide();
    await wait(700);
  },
  connect: `// in a <script type="module">, so that it runs after the piece's own script
// first delete data-xpui-sample from the markup: it stands for the sample amount
const balance = XPUI.privateBalance.mount(document.querySelector(".xpui-private-balance"));

// asked only while somebody looks, and forgotten when they let go: until then the amount is in no page and in no script.
// it answers with the amount as it is to be read, such as "$1,234.56"
const amount = () => readBalance(); // your own work
balance.set(amount);`,
  rest: (balance) => balance.hide(),
};
