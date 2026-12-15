import { ownId, putBack } from "../../behaviours/attributes.ts";
import { upward } from "../../behaviours/floating.ts";
import type { Color } from "../../behaviours/sky.ts";
import { mount as button } from "../button/button.ts";
import { hex } from "./colour.ts";

function read(text: string): Color | undefined {
  const parts = text?.match(/[\d.]+/g)?.map(Number);
  return parts && parts.length >= 3 ? [parts[0]!, parts[1]!, parts[2]!] : undefined;
}

/** What a page switches its ground or its accent with. */
const SWITCHES = ["data-xpui-theme", "data-xpui-ground", "data-xpui-look", "data-xpui-accent", "data-theme", "data-accent", "class"];

/**
 * The page's real ground, its accent and the colour of its focus ring, now and whenever one of them changes. A switch on
 * anything around the picker is heard in the same frame, and so is the system's setting, by the size of `from`. What is changed in another way, such as by a style sheet or by a
 * move into another box, starts a transition or an animation that nobody sees (`__ground` in the CSS), and the browser says
 * so one frame later. While nothing changes, nothing runs. Gives back the look at it, for when the picker comes into the page or that size changes.
 */
export function palette(root: HTMLElement, from: HTMLElement, signal: AbortSignal, update: (ground: Color, ring: string, accent?: string) => void): () => void {
  const { defaultView, documentElement: html, body } = root.ownerDocument, view = defaultView!;
  let seen = "", around: Node[] = [];
  const refresh = (): void => {
    const { color, backgroundColor, outlineColor } = view.getComputedStyle(from), key = [color, backgroundColor, outlineColor].join();
    if (key === seen) return;
    seen = key;
    const accent = read(color);
    update(read(backgroundColor) ?? [255, 255, 255], outlineColor, accent && hex(accent));
  };
  const observer = new MutationObserver(refresh);
  const look = (): void => {
    const now = upward(root).filter((node) => node.nodeType === 1);
    if (now.length !== around.length || now.some((node, i) => node !== around[i])) {
      observer.disconnect();
      around = now;
      // a box in between may be moved by its style in every frame: only these three are asked about theirs
      for (const node of now) observer.observe(node, { attributeFilter: [root, html, body].includes(node as HTMLElement) ? [...SWITCHES, "style"] : SWITCHES });
    }
    refresh();
  };
  for (const name of ["transitionrun", "animationstart"]) from.addEventListener(name, look, { signal });
  signal.addEventListener("abort", () => observer.disconnect());
  look();
  return look;
}

/** Ties the label and the sentence below again when there are several pickers on one page. */
export function prepare(root: HTMLElement, signal: AbortSignal) {
  const get = <T extends Element = HTMLElement>(selector: string): T => root.querySelector<T>(selector)!;
  const input = get<HTMLInputElement>(".xpui-form-field__control"), label = get("label.xpui-form-field__label"), fault = get(".xpui-form-field__says");
  putBack(signal, [[input, "id", "autocomplete", "spellcheck"], [label, "for"], [fault, "id"]]);
  label.setAttribute("for", ownId(input));
  ownId(fault);
  input.setAttribute("autocomplete", "off");
  input.setAttribute("spellcheck", "false");
  return { input, get };
}

type Dropper = new () => { open(options: { signal: AbortSignal }): Promise<{ sRGBHex: string }> };
/** The browser's own eyedropper. Where there is none, there is no button either. */
export function eyedropper(drop: HTMLElement, signal: AbortSignal, tell: (hex?: string) => void): void {
  const Eye = (drop.ownerDocument.defaultView as Window & { EyeDropper?: Dropper }).EyeDropper;
  if (typeof Eye !== "function") return;
  drop.removeAttribute("hidden");
  const shows = button(drop);
  signal.addEventListener("abort", () => { shows.destroy(); drop.setAttribute("hidden", ""); });
  drop.addEventListener("click", async () => {
    let picked: string | undefined;
    try { picked = (await new Eye().open({ signal })).sRGBHex; }
    catch (error) { if ((error as Error)?.name === "AbortError") return; }
    if (!signal.aborted) tell(picked);
  }, { signal });
}
