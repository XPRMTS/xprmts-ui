import type { Demo, DemoFor, Scene } from "../../core/demo.ts";
import type { mount } from "./command-menu.ts";

type Menu = ReturnType<typeof mount>;

/** Only a menu that stands open on the page moves by itself. The other one would open over what somebody is reading. */
const play: Scene<Menu> = async (menu, { wait }) => {
  for (const value of ["hide-finished", "spacing"]) {
    menu.point(value);
    await wait(800);
  }
  menu.into("theme"); // its name goes up into the search line
  await wait(1100);
  menu.point("theme-dark");
  await wait(900);
  menu.back(); // and comes down again
  await wait(1100);
  menu.search("hid");
  await wait(1000);
};

const connect = `// in a <script type="module">, so that it runs after the menu's own script
const menu = XPUI.commandMenu.mount(document.querySelector(".xpui-command-menu"));

menu.root.addEventListener("xpui-command-menu-run", ({ detail }) => {
  run(detail.value); // your own work: one switch over the values you gave your commands
});`;

const rest = (menu: Menu): void => {
  menu.back();
  menu.search("");
  menu.point();
};

const answer = { none: "It tells the page which command was chosen, and needs no word back." } as const;

/** Over the page it opens only by a press, so nothing is played. */
export const demo: Demo<Menu> = { answer, play: { none: "It opens over the page, and only someone who presses its button asks for that." }, connect, rest };

export const demoStanding: Demo<Menu> = { answer, play, connect, rest };

export const demoFor: DemoFor<Menu> = ({ stands = false }) => (stands ? demoStanding : demo);
