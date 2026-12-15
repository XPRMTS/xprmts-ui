import { mock } from "node:test";
import { asRoot, FakeElement, openPage, type FakePage } from "../../../test/support/page.ts";

type Hear = (event: Event) => void;
interface Heard { readonly type: string; readonly hear: Hear; readonly capture: boolean }
interface Box { left: number; top: number; width: number; height: number }

/** For the tests of the two pieces that are held: a piece's real markup as a small tree that events run through as in a browser. */
export class Part extends FakeElement {
  readonly heard: Heard[] = [];
  readonly tag: string;
  above: Part | undefined;
  kids: (Part | string)[] = [];
  box: Box = { left: 0, top: 0, width: 0, height: 0 };
  scale = 1;
  /** Told of everything that is ever written into the tree: text, attributes and styles. */
  wrote: (text: string) => void = () => {};
  sees: (part: Part) => void = () => {};

  constructor(tag: string, page: FakeElement["ownerDocument"], attributes: Record<string, string> = {}, above?: Part) {
    super(page, attributes, above);
    this.tag = tag;
    this.above = above;
    if (above) [this.wrote, this.sees] = [above.wrote, above.sees];
    const { setProperty } = this.style;
    Object.assign(this.style, {
      setProperty: (name: string, value: string): void => (this.wrote(value), setProperty(name, value)),
      getPropertyValue: (name: string): string => this.style.properties.get(name) ?? "",
    });
  }

  override addEventListener(type: string, hear: Hear | { handleEvent: Hear }, options?: AddEventListenerOptions | boolean): void {
    const { capture = false, signal } = typeof options === "object" ? options : { capture: options };
    if (signal?.aborted) return;
    const entry = { type, hear: typeof hear === "function" ? hear : (event: Event): void => hear.handleEvent(event), capture };
    this.heard.push(entry);
    signal?.addEventListener("abort", () => void this.heard.splice(this.heard.indexOf(entry), 1));
  }
  /** Down from the window, and up again. */
  override dispatchEvent(event: Event): boolean {
    if (!Object.hasOwn(event, "target")) Object.defineProperty(event, "target", { value: this, configurable: true });
    let isStopped = false;
    const stop = (): void => void (isStopped = true);
    Object.defineProperties(event, { stopPropagation: { value: stop, configurable: true }, stopImmediatePropagation: { value: stop, configurable: true } });
    const way: Part[] = [];
    for (let at: Part | undefined = this; at; at = at.above) way.push(at);
    Object.defineProperty(event, "composedPath", { value: () => way, configurable: true });
    const rounds = [...way.toReversed().map((part) => [part, true] as const), ...(event.bubbles ? way : [this]).map((part) => [part, false] as const)];
    for (const [part, capture] of rounds) for (const its of [...part.heard]) if (!isStopped && its.type === event.type && its.capture === capture) its.hear(event);
    return !event.defaultPrevented;
  }

  get textContent(): string {
    return this.kids.map((kid) => (typeof kid === "string" ? kid : kid.textContent)).join("");
  }
  set textContent(text: string) {
    this.wrote(text);
    this.kids = text === "" ? [] : [text];
  }
  override setAttribute(name: string, value: string): void {
    this.wrote(value);
    super.setAttribute(name, value);
  }
  get id(): string {
    return this.getAttribute("id") ?? "";
  }
  set id(id: string) {
    this.setAttribute("id", id);
  }
  set className(name: string) {
    this.setAttribute("class", name);
  }
  set ariaHidden(value: string) {
    this.setAttribute("aria-hidden", value);
  }
  get inert(): boolean {
    return this.hasAttribute("inert");
  }
  set inert(on: boolean) {
    if (on) this.setAttribute("inert", "");
    else this.removeAttribute("inert");
  }
  get parentElement(): Part | undefined {
    return this.above;
  }
  get isConnected(): boolean {
    return this.tag === "#window" || (this.above?.isConnected ?? false);
  }
  get offsetWidth(): number {
    this.sees(this);
    return this.box.width;
  }
  get offsetHeight(): number {
    this.sees(this);
    return this.box.height;
  }
  get offsetTop(): number {
    return this.box.top;
  }
  getBoundingClientRect(): object {
    this.sees(this);
    const [left, top, width, height] = [this.box.left, this.box.top, this.box.width, this.box.height].map((its) => its * this.scale) as [number, number, number, number];
    return { left, top, width, height, x: left, y: top, right: left + width, bottom: top + height };
  }

  matches(selector: string): boolean {
    return selector.split(",").some((one) => {
      const [, tag, rest] = one.trim().match(/^([a-z]*)(.*)$/)!;
      if (tag && tag !== this.tag) return false;
      return [...rest!.matchAll(/\.([\w-]+)|\[([\w-]+)(?:(~?=)"([^"]*)")?\]|:([\w-]+)/g)].every(([, name, attribute, how, value, state]) => {
        if (name) return (this.getAttribute("class") ?? "").split(" ").includes(name);
        if (state) return state === "disabled" && this.hasAttribute("disabled");
        const has = this.getAttribute(attribute!);
        return has !== null && (how === undefined || (how === "=" ? has === value : has.split(" ").includes(value!)));
      });
    });
  }
  override closest(selector: string): Part | null {
    for (let at: Part | undefined = this; at; at = at.above) if (at.matches(selector)) return at;
    return null;
  }
  contains(other: unknown): boolean {
    for (let at = other as Part | undefined | null; at; at = at.above) if (at === this) return true;
    return false;
  }
  querySelectorAll(selector: string): Part[] {
    return this.kids.flatMap((kid) => (typeof kid === "string" ? [] : [...(kid.matches(selector) ? [kid] : []), ...kid.querySelectorAll(selector)]));
  }
  override querySelector(selector: string): Part | null {
    return this.querySelectorAll(selector)[0] ?? null;
  }
  prepend(kid: Part): void {
    kid.above = kid.parent = this;
    this.kids.unshift(kid);
  }
  append(kid: Part): void {
    kid.above = kid.parent = this;
    this.kids.push(kid);
  }
  replaceChildren(...kids: Part[]): void {
    this.kids = [];
    for (const kid of kids) this.append(kid);
  }
  remove(): void {
    const { above } = this;
    if (!above) return;
    above.kids = above.kids.filter((kid) => kid !== this);
    this.above = this.parent = undefined;
    for (const tell of [...removals]) tell();
  }
  getAnimations(): unknown[] {
    return [];
  }
  focus(): void {
    const top = this.ownerDocument as unknown as { activeElement?: Part };
    const before = top.activeElement;
    if (before === this) return;
    top.activeElement = this;
    before?.dispatchEvent(Object.assign(new Event("blur")));
    before?.dispatchEvent(Object.defineProperty(new Event("focusout", { bubbles: true }), "relatedTarget", { value: this }));
  }
}
const removals = new Set<() => void>();

const VOID = /^(?:img|br|input|hr)$/;

/** Only for our own markup, which the build has made: each tag is closed, and each attribute has its quotes. */
function parse(markup: string, above: Part): Part {
  let at = above;
  for (const [, close, tag, attributes, text] of markup.matchAll(/<(\/?)([a-z][\w]*)((?:[^>"]|"[^"]*")*)>|([^<]+)/g)) {
    if (text !== undefined) {
      if (text.trim()) at.kids.push(text);
    } else if (close) at = at.above!;
    else {
      const its = Object.fromEntries([...attributes!.matchAll(/([\w-]+)(?:="([^"]*)")?/g)].map(([, name, value = ""]) => [name, value]));
      const part = new Part(tag!, above.ownerDocument, its, at);
      at.kids.push(part);
      if (!VOID.test(tag!)) at = part;
    }
  }
  return above.kids[0] as Part;
}

/** A page with one piece on it, a button beside it, a clock, and hands. */
export interface Held {
  readonly page: FakePage;
  readonly root: Part;
  readonly outside: Part;
  readonly view: Part;
  readonly own: Part;
  /** Everything that was written into the page after the markup. */
  readonly written: string[];
  /** Finds a part of the piece by the end of its class. */
  part(name: string): Part;
  wait(ms: number): void;
  /** As a browser tells of it: where it is in the root's pixels, and a click only when someone lets go on the same button. */
  pointer(type: string, on: Part, x: number, y: number, more?: object): Event;
  key(type: "keydown" | "keyup", name: string, more?: object): Event;
  /** A click no pointer made and no key. */
  tell(on: Part): void;
  click(on: Part): void;
  resize(): void;
}

let clock = 1000;
/** For beforeEach: a clock the test turns, for the timers, the frames and the events alike. */
export function startClock(): void {
  clock = 1000;
  mock.timers.enable({ apis: ["setTimeout"] });
  mock.method(performance, "now", () => clock);
}

/** `layout` gives the parts their boxes, also again and again: what it says may depend on the text in them. */
export function openHeld(markup: string, name: string, layout: (part: Part) => Partial<Box> | undefined, scale = 1): Held {
  const page = openPage();
  removals.clear();
  const base = page.html.ownerDocument;
  const view = new Part("#window", base);
  const own = new Part("#document", base, {}, view);
  const written: string[] = [];
  own.wrote = (text) => void written.push(text);
  own.sees = (part) => void Object.assign(part.box, layout(part));
  Object.assign(view, { matchMedia: () => base.defaultView!.matchMedia(), getComputedStyle: (part: Part) => ({ direction: "ltr", getPropertyValue: (its: string) => part.style.properties.get(its) ?? "" }), navigator: {} });
  Object.assign(own, { documentElement: page.html, defaultView: view, visibilityState: "visible", createElement: (tag: string) => new Part(tag, own as never, {}, undefined) });
  Object.defineProperty(own, "ownerDocument", { value: own });

  const ofRuntime = globalThis.MutationObserver;
  const sizes = new Set<() => void>();
  Object.assign(globalThis, {
    MutationObserver: class {
      readonly #its;
      readonly #call: () => void;
      constructor(call: () => void) {
        this.#call = call;
        this.#its = new ofRuntime(call);
      }
      observe(on: Node, options: MutationObserverInit): void {
        if (options.childList) removals.add(this.#call);
        else this.#its.observe(on, options);
      }
      disconnect(): void {
        removals.delete(this.#call);
        this.#its.disconnect();
      }
    },
    ResizeObserver: class {
      readonly #call: () => void;
      constructor(call: () => void) {
        this.#call = call;
      }
      observe(): void {
        sizes.add(this.#call);
      }
      disconnect(): void {
        sizes.delete(this.#call);
      }
    },
  });

  const body = new Part("body", own as never, {}, own);
  own.kids.push(body);
  const root = parse(markup.slice(markup.indexOf("\n\n") + 2), body);
  const outside = new Part("button", own as never, {}, body);
  for (const its of [root, ...root.querySelectorAll(`[class]`)]) its.scale = scale;
  // the runtime watches for stillness from the html element
  body.parent = page.html;
  const part = (end: string): Part => {
    const found = root.querySelector(`.xpui-${name}__${end}`);
    if (!found) throw new Error(`there is no ${end} in the markup`);
    return found;
  };

  const make = (type: string, fields: object): Event => {
    const event = new Event(type, { bubbles: true, cancelable: true });
    for (const [key, value] of Object.entries({ timeStamp: clock, ...fields })) Object.defineProperty(event, key, { value, configurable: true });
    return event;
  };
  const send = (type: string, on: Part, fields: object): Event => {
    const event = make(type, fields);
    on.dispatchEvent(event);
    return event;
  };
  let pressed: string | undefined;
  return {
    page, root, outside, view, own, written, part,
    wait(ms) {
      for (let gone = 0; gone < ms; gone += 10) {
        clock += 10;
        mock.timers.tick(10);
        page.frames(1, 10);
      }
    },
    pointer: (type, on, x, y, more = {}) =>
      send(type, on, { pointerId: 1, pointerType: "mouse", isPrimary: true, button: type === "pointermove" ? -1 : 0, buttons: type === "pointerup" || type === "pointercancel" ? 0 : 1, clientX: x * scale, clientY: y * scale, ...more }),
    key(type, name, more = {}) {
      const on = (own as unknown as { activeElement?: Part }).activeElement ?? body;
      const event = send(type, on, { key: name, repeat: false, ...more });
      if (event.defaultPrevented) return event;
      if (type === "keydown" && name === " ") pressed ??= on.id || "this";
      const isClick = (type === "keydown" && name === "Enter") || (type === "keyup" && name === " " && pressed !== undefined);
      if (type === "keyup") pressed = undefined;
      if (isClick && on.tag === "button" && !on.hasAttribute("inert")) send("click", on, { detail: 0 });
      return event;
    },
    tell: (on) => void send("click", on, { detail: 0 }),
    click(on) {
      on.focus();
      send("click", on, { detail: 1, clientX: 0, clientY: 0 });
    },
    resize: () => [...sizes].forEach((tell) => tell()),
  };
}

export { asRoot };
