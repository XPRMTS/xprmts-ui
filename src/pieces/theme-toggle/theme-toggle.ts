import { createSprings, millisecondsOf } from "../../behaviours/springs.ts";
import { createMount } from "../../core/runtime/index.ts";
import { curves, springs, times } from "../../tokens/motion.ts";
import { mountButtons } from "../button/inside.ts";
import { themes, type Theme } from "./themes.ts";

export const defaults = {
  /** Whether it can also go along with the visitor's own system. */
  system: true,
};

/** What it tells the page, on its root: `{ theme, look }`. The page remembers it. */
export const events = { change: "xpui-theme-toggle-change" } as const;

export type Look = "light" | "dark";

/** The edge between the two looks, on its way over the page. */
interface Spread {
  readonly under: Look;
  requested: Theme;
  running: boolean;
  readonly controls: Set<() => void>;
  reverseOnce?: () => void;
  quiet?: ReturnType<typeof setTimeout>;
  edge?: Animation;
}

const spreads = new WeakMap<HTMLElement, Spread>();
const TURNS = Array.from({ length: 8 }, (_, i) => (i * Math.PI) / 4);

/**
 * The sign at a place of the dial: a sun, a half disc, a sickle. Its inner edge is half an ellipse and its rays have a length,
 * so each goes over into the next. `all` is the whole disc behind it.
 */
function draw(at: number): { readonly lit: string; readonly all: string; readonly rays: string } {
  const sun = Math.max(0, 1 - at);
  const size = 6.75 - 3.25 * sun;
  const reach = at < 1 ? sun : (1 - at) * 0.42;
  const arc = (wide: number, way: number, y: number): string => `A${(size * wide).toFixed(3)} ${size.toFixed(3)} 0 0 ${way} 8 ${y.toFixed(3)}`;
  const ray = (turn: number): string => [5.6, 5.6 + 1.5 * sun].map((far) => `${(8 + far * Math.cos(turn)).toFixed(3)} ${(8 + far * Math.sin(turn)).toFixed(3)}`).join("L");
  return {
    lit: `M8 ${(8 - size).toFixed(3)}${arc(1, 1, 8 + size)}${arc(Math.abs(reach), reach > 0 ? 1 : 0, 8 - size)}`,
    all: `M8 ${(8 - size).toFixed(3)}${arc(1, 1, 8 + size)}${arc(1, 1, 8 - size)}`,
    rays: sun > 0.02 ? `M${TURNS.map(ray).join("M")}` : "",
  };
}

/**
 * One button for light, dark and as the system has it. The new look spreads over the page from the button's own disc, and
 * turns round where it is when the button is pressed again. It writes `data-xpui-theme` and `data-xpui-ground` on the page, or
 * on the `data-xpui-theme-area` around it, and every other toggle there follows.
 */
export const mount = createMount(defaults, ({ root, options, motion, signal }) => {
  const page = root.ownerDocument;
  const view = page.defaultView!;
  const target = root.closest<HTMLElement>("[data-xpui-theme-area]") ?? page.documentElement;
  const sign = root.querySelector<SVGElement>(".xpui-theme-toggle__sign")!;
  const lines = (["lit", "all", "rays"] as const).map((name) => [name, root.querySelector<SVGElement>(`.xpui-theme-toggle__${name}`)!] as const);
  const said = root.querySelector<HTMLElement>(".xpui-theme-toggle__said")!;
  const words = [...root.querySelectorAll<HTMLElement>(".xpui-theme-toggle__word")];
  const system = view.matchMedia("(prefers-color-scheme: dark)");

  const lookOf = (theme: Theme): Look => (theme === "system" ? (system.matches ? "dark" : "light") : theme);
  const lookNow = (): Look => (target.getAttribute("data-xpui-ground") === "dark" ? "dark" : "light");
  /** What the page says. If that is only a look, then that one. */
  function written(): Theme {
    const said = target.getAttribute("data-xpui-theme") ?? target.getAttribute("data-xpui-ground");
    const theme = themes.find((one) => one === said) ?? "system";
    return theme === "system" && !options.system ? lookOf(theme) : theme;
  }

  let theme = written();

  const dial = createSprings({ root, motion, signal }, { at: themes.indexOf(theme), aside: 0 }, ({ at, aside }) => {
    const drawn = draw(at);
    for (const [name, line] of lines) line.setAttribute("d", drawn[name]);
    root.style.setProperty("--xpui-theme-toggle-at", String(at));
    root.style.setProperty("--xpui-theme-toggle-aside", `${aside}px`);
  });
  /** The button is as wide as its longest word, and the sign and the word stand in its middle together. */
  function goal(): { readonly at: number; readonly aside: number } {
    const widths = words.map(({ offsetWidth }) => offsetWidth);
    const at = themes.indexOf(theme);
    return { at, aside: (Math.max(0, ...widths) - (widths[at] ?? 0)) / 2 };
  }
  function show(): void {
    if (said.textContent !== words[themes.indexOf(theme)]?.textContent) said.textContent = words[themes.indexOf(theme)]?.textContent ?? "";
    dial.to(goal(), springs.turn);
  }

  /** All at once: what fades from colour to colour by itself would still have the old one where the edge has passed. */
  function paint(choice = theme): void {
    const look = lookOf(choice);
    target.setAttribute("data-xpui-turning", "");
    target.setAttribute("data-xpui-theme", choice);
    target.setAttribute("data-xpui-ground", look);
    root.dispatchEvent(new CustomEvent(events.change, { bubbles: true, detail: { theme: choice, look } }));
    void view.getComputedStyle(target).color;
    void target.offsetWidth;
    target.removeAttribute("data-xpui-turning");
  }

  function turn(to: Theme): void {
    if (signal.aborted) return;
    theme = to;
    show();
    const active = spreads.get(target);
    if (active) {
      active.controls.add(sync);
      active.requested = theme;
      active.reverseOnce?.();
      clearTimeout(active.quiet);
      active.quiet = setTimeout(() => {
        delete active.quiet;
        if (!active.running) settle(active);
      }, times.micro);
      return;
    }
    const canReveal = !motion.reduced && typeof page.startViewTransition === "function" && !page.documentElement.hasAttribute("data-xpui-spreads");
    if (!canReveal || lookOf(theme) === lookNow()) return paint();
    spreadOut();
  }

  function settle(mine: Spread): void {
    if (spreads.get(target) !== mine) return;
    spreads.delete(target);
    if (written() !== mine.requested || lookNow() !== lookOf(mine.requested)) paint(mine.requested);
    for (const refresh of mine.controls) refresh();
  }

  function spreadOut(): void {
    const mine: Spread = { under: lookNow(), requested: theme, running: true, controls: new Set([sync]) };
    spreads.set(target, mine);
    page.documentElement.setAttribute("data-xpui-spreads", "");
    const end = (): void => {
      if (spreads.get(target) !== mine) return;
      delete mine.reverseOnce;
      mine.edge?.cancel();
      delete mine.edge;
      mine.running = false;
      page.documentElement.removeAttribute("data-xpui-spreads");
      if (!mine.quiet) settle(mine);
    };
    let passing: ViewTransition;
    try {
      passing = page.startViewTransition(() => {
        if (spreads.get(target) === mine && lookOf(mine.requested) !== mine.under) paint(mine.requested);
      });
    } catch {
      end();
      return;
    }
    void passing.ready.then(() => {
      if (signal.aborted || spreads.get(target) !== mine || motion.reduced || lookNow() === mine.under) return;
      const { left, top, width, height } = sign.getBoundingClientRect();
      const [x, y] = [left + width / 2, top + height / 2];
      const far = Math.hypot(Math.max(x, view.innerWidth - x), Math.max(y, view.innerHeight - y));
      // it begins exactly as large as the disc in the button
      const from = `circle(${(width * 6.75) / 16}px at ${x}px ${y}px)`;
      const asked = millisecondsOf(view.getComputedStyle(root).getPropertyValue("--xpui-time-light"));
      const edge = page.documentElement.animate(
        { clipPath: [from, `circle(${far}px at ${x}px ${y}px)`] },
        { duration: asked ?? times.light, easing: `cubic-bezier(${curves.morph.join()})`, fill: "both", pseudoElement: "::view-transition-new(root)" },
      );
      mine.edge = edge;
      // A second press can retract the reveal. Further presses only update
      // the destination, so a burst cannot keep a snapshot alive indefinitely.
      mine.reverseOnce = () => {
        if (lookOf(mine.requested) !== mine.under || edge.playState !== "running") return;
        delete mine.reverseOnce;
        edge.reverse();
        edge.onfinish = () => {
          if (mine.edge === edge && lookNow() !== mine.under) paint(lookOf(mine.requested) === mine.under ? mine.requested : mine.under);
        };
      };
      mine.reverseOnce();
    }).catch(() => passing.skipTransition());
    void passing.finished.then(end, end);
  }

  /** The next one always looks different, as long as there is one that does. */
  function next(current = spreads.get(target)?.requested ?? theme): Theme {
    const other: Look = lookOf(current) === "dark" ? "light" : "dark";
    if (!options.system || current === "system") return other;
    return lookOf("system") === current ? "system" : other;
  }
  root.addEventListener("click", (event) => {
    if ((event.target as Element).closest(".xpui-button")) turn(next());
  }, { signal });

  system.addEventListener("change", () => void (theme === "system" && !spreads.has(target) && paint()), { signal });
  function sync(): void {
    if (signal.aborted) return;
    const active = spreads.get(target);
    active?.controls.add(sync);
    const choice = active?.requested ?? written();
    if (choice === theme) return;
    theme = choice;
    show();
  }
  const others = new MutationObserver(sync);
  others.observe(target, { attributeFilter: ["data-xpui-theme", "data-xpui-ground"] });

  mountButtons(root, signal);
  if (!target.hasAttribute("data-xpui-ground")) {
    target.setAttribute("data-xpui-theme", theme);
    target.setAttribute("data-xpui-ground", lookOf(theme));
  }
  said.textContent = words[themes.indexOf(theme)]?.textContent ?? "";
  dial.set(goal());
  void page.fonts?.ready.then(() => void (signal.aborted || dial.set(goal())));
  signal.addEventListener("abort", () => others.disconnect());

  return {
    /** "light", "dark" or "system". */
    theme: (): Theme => spreads.get(target)?.requested ?? theme,
    /** As a press does, with the edge. */
    set: (to: Theme): void => void (to !== (spreads.get(target)?.requested ?? theme) && themes.includes(to) && turn(to)),
  };
});
