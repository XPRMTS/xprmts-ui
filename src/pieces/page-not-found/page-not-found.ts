import { announce, prepareAnnounce } from "../../behaviours/announce.ts";
import { createSprings } from "../../behaviours/springs.ts";
import { onTouch } from "../../behaviours/touch.ts";
import { createMount } from "../../core/runtime/index.ts";
import { springs } from "../../tokens/motion.ts";
import { mount as mountButton } from "../button/button.ts";
import { findPage } from "./address.ts";
import { answers } from "./answer.ts";
import { brush } from "./brush.ts";
import { hang } from "./hang.ts";
import { lettersIn, type Letter } from "./letters.ts";
import { prefix, write } from "./markup.ts";

export const defaults = {};
/** The example stays right this long once the pointer or the keyboard has left, and after a tap. */
const STAYS = 2400;

export const mount = createMount(defaults, (context) => {
  const { root, signal, motion } = context;
  const view = root.ownerDocument.defaultView!;
  const find = (name: string) => root.querySelector<HTMLElement>(`.${prefix}${name}`)!;
  const link = find("suggest") as HTMLAnchorElement;
  const large = find("large");
  const example = root.hasAttribute("data-xpui-example");
  const line = find("line");
  let letters: Letter[] = [];
  let turns: HTMLElement[] = [];
  let shift = 0; // the sentence gets shorter, and stays in the middle
  let near = false;
  let going = "";
  let right = false; // the example: the word is whole, and no page has opened
  let later: ReturnType<typeof setTimeout> | undefined;
  let size = 60;
  let fall = 0;
  const button = mountButton(link, { holdMs: 1e9 });
  const answer = answers(root, link, button, signal);
  prepareAnnounce(context);
  signal.addEventListener("abort", button.destroy);

  // lift: 0 hangs, 1 is up on its line. way: 0 where it was typed, 1 where it belongs
  const move = createSprings(context, { lift: 0, way: 0 }, draw);
  const loose = () => letters.filter(({ rest }) => rest);
  const pendulums = hang(signal, loose, () => move.now.lift, draw);

  function draw(): void {
    const { lift, way } = move.now;
    for (const { kind, face, angle, by, rest, long } of letters) {
      const loosened = rest && !long ? size * (1 - lift) : 0;
      const [aside, sag] = [0.05 * loosened, 0.13 * loosened]; // its foot goes one way, so it goes the other: it stays in the middle of its room
      const down = kind === "second" ? Math.sin(Math.PI * way) * 0.46 * size
        : kind === "out" ? way * way * fall : kind === "in" ? (way - 1) * fall : 0;
      face.style.transform = `translate(${by * way + aside}px, ${sag + down}px) rotate(${kind === "out" ? angle + way * 24 : angle}deg)`;
    }
    for (const words of turns) words.style.setProperty("--xpui-page-not-found-swap", String(way));
    line.style.transform = `translateX(${shift * way}px)`;
    if (going && lift === 1 && way === 1 && !pendulums.moving) arrive();
  }

  function arrive(): void {
    const href = going;
    going = "";
    right = true;
    if (!example) return view.location.assign(href);
    announce(root, "This page exists");
    if (!near) later = setTimeout(loosen, STAYS);
  }
  function settle(): void {
    const still = motion.reduced;
    if (still) hangStill();
    move.to({ lift: near && !still ? 0.5 : 0, way: 0 }, springs.turn, { lift: 20, way: fall });
    if (!still) pendulums.wake();
  }
  function loosen(): void {
    clearTimeout(later);
    right = false;
    answer.to("ask");
    settle();
  }

  /** Both spellings stand there, one unseen: their places are read once, and again when the size changes. */
  function measure(): void {
    if (signal.aborted) return;
    size = parseFloat(view.getComputedStyle(large).fontSize) || 60;
    fall = large.getBoundingClientRect().height || 2 * size;
    const places = letters.map(({ slot, goal }) => goal ? goal.getBoundingClientRect().left - slot.getBoundingClientRect().left : 0);
    const [old, now] = ["before", "after"].map((name) => find(name).firstElementChild!.getBoundingClientRect().width) as [number, number];
    shift = Math.round((old - now) / 2);
    letters.forEach((letter, i) => { letter.by = places[i]!; });
    draw();
  }
  function read(): void {
    letters = lettersIn(large);
    turns = Array.from(root.querySelectorAll<HTMLElement>(`.${prefix}turn`));
    measure();
    sizes.disconnect();
    for (const node of [large, ...large.children]) sizes.observe(node); // the words too: a font may come late
  }
  const sizes = new view.ResizeObserver(measure);
  read();

  onTouch(link, signal, {
    near(on) {
      near = on;
      if (right) {
        if (on) clearTimeout(later);
        else later = setTimeout(loosen, STAYS);
      } else if (!going && !motion.reduced) settle();
    },
  }, ["Enter"]);
  link.addEventListener("keydown", (event) => {
    if (event.key === "Enter" && event.repeat) event.preventDefault();
  }, { signal });
  link.addEventListener("click", (event) => {
    if (event.defaultPrevented) return;
    const elsewhere = event.ctrlKey || event.metaKey || event.altKey || event.shiftKey || event.button > 0;
    if (example) event.preventDefault();
    const fixes = letters.some(({ kind }) => kind !== "stay" && kind !== "lost");
    if (right && example && !elsewhere) return loosen(); // it only pretends: the next press begins again
    if (elsewhere || !fixes || right || (motion.reduced && !example)) return;
    event.preventDefault();
    if (going) return;
    going = link.getAttribute("href")!;
    answer.to("open");
    move.to({ lift: 1 }, springs.turn, { lift: 20 });
    move.to({ way: 1 }, springs.follow, { way: Math.max(fall, size) });
    if (motion.reduced) for (const letter of loose()) letter.angle = letter.speed = 0;
    else pendulums.wake();
    draw();
  }, { signal });
  if (example) link.addEventListener("auxclick", (event) => event.preventDefault(), { signal });

  brush(large, signal, {
    size: () => size,
    loose: () => motion.reduced || going || right ? [] : loose(),
    wake: () => pendulums.wake(),
  });

  // the sign has just been hung up: they still swing a little
  if (!motion.reduced) {
    for (const letter of loose()) letter.speed = letter.rest * (letter.long ? 5 : 9);
    pendulums.wake();
  }
  function hangStill(): void {
    for (const letter of letters) [letter.angle, letter.speed] = [letter.rest, 0];
  }
  function rest(): void {
    going = "";
    right = false;
    clearTimeout(later);
    answer.set("ask");
    hangStill();
    move.set({ lift: 0, way: 0 });
  }
  motion.onChange((reduced) => { if (reduced) rest(); });
  view.addEventListener("pageshow", ({ persisted }) => { if (persisted) rest(); }, { signal });
  signal.addEventListener("abort", () => {
    clearTimeout(later);
    sizes.disconnect();
    for (const node of [line, ...turns, ...letters.map(({ face }) => face)]) node.removeAttribute("style");
  });
  return {
    /** Another address, and the paths that exist. */
    set(address: string, paths: readonly string[]): void {
      if (signal.aborted) return;
      write(root, findPage(address, paths));
      rest();
      read();
    },
  };
});
