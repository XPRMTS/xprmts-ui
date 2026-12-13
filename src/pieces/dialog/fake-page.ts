import { FakeElement, openPage, type FakePage } from "../../../test/support/page.ts";

/**
 * Only for tests, and nothing that is built imports it: a page small enough to read, with a piece's own markup in it, a focus,
 * events that travel down and up, popovers, modal dialogs and forms. It has no layout: a test says how large things are. What a
 * real browser does with them is checked in a real one. Dialog, tabs, drawer and segmented switch share it; the popover has
 * the same without dialogs.
 */
type Listener = { type: string; run: (event: Event) => void; capture: boolean };
type Box = { left: number; top: number; width: number; height: number };

/** What an observer of the whole page hears when something leaves it. */
const TAKEN_OUT = "#taken-out";
const VOID = /^(?:input|path|rect|circle|br|img)$/;
const kebab = (name: string): string => name.replace(/[A-Z]/g, (letter) => `-${letter.toLowerCase()}`);
const unescape = (text: string): string => text.replace(/&(amp|lt|gt|quot|#39|NoBreak);/g, (_, name: string) => ({ amp: "&", lt: "<", gt: ">", quot: '"', "#39": "'" })[name] ?? "");

/** Reads like a style object: `style.left = "3px"`, and the same thing as `getPropertyValue("left")`. */
function styles(properties: Map<string, string>): Record<string, string> {
  const own: Record<string, unknown> = {
    properties,
    setProperty: (name: string, value: string) => void properties.set(name, value),
    removeProperty: (name: string) => void (name === "inset" ? [name, "left", "top"] : [name]).forEach((one) => properties.delete(one)),
    getPropertyValue: (name: string) => properties.get(name) ?? "",
  };
  return new Proxy(own, {
    get: (_, name: string) => own[name] ?? properties.get(kebab(name)) ?? "",
    set: (_, name: string, value: string) => (value === "" ? properties.delete(kebab(name)) : properties.set(kebab(name), value), true),
  }) as Record<string, string>;
}

/** Puts properties on a thing that nobody sees who prints it. */
function hide(on: object, properties: object): void {
  for (const [name, value] of Object.entries(properties)) Object.defineProperty(on, name, { value, writable: true, configurable: true, enumerable: false });
}

/** An event that sets off another, and that one the next: more of them inside each other than any piece needs. */
const MOST_NESTED = 60;
let made = 0;

/**
 * All of its properties but `is` are hidden. A failing `assert.equal` prints both sides a thousand levels deep, and from any
 * element every other one can be reached in both directions: printing one would follow every path there is through the page,
 * until the memory of the computer is full. `is` has a number of its own, so `deepEqual` still tells two elements apart.
 */
export class Item extends FakeElement {
  override readonly is: string;
  readonly localName: string;
  readonly listeners: Listener[] = [];
  readonly nodes: (Item | string)[] = [];
  override readonly style = styles(new Map()) as never;
  parentNode: Item | null = null;
  box: Box = { left: 0, top: 0, width: 100, height: 40 };
  value = "";
  scrollTop = 0;
  currentCSSZoom = 1;
  #open = false;
  #modal = false;
  #before: Item | undefined; // what had the focus when the dialog opened
  #checked = false;
  readOnly = false;
  readonly page: Page;

  constructor(page: Page, localName: string, attributes: Readonly<Record<string, string>> = {}) {
    super(page.document as never, attributes);
    this.page = page;
    this.localName = localName;
    this.value = attributes.value ?? "";
    this.#checked = "checked" in attributes;
    this.is = `${localName}${attributes.class ? `.${attributes.class}` : ""} no. ${++made}`;
    Object.defineProperty(this, "children", { get: () => this.nodes.filter((node) => node instanceof Item) });
    for (const name of Object.keys(this)) if (name !== "is") Object.defineProperty(this, name, { enumerable: false });
  }

  /** A property of the same name is an attribute: `id`, `popover`, `ariaHidden`. */
  get id(): string { return this.getAttribute("id") ?? ""; }
  set id(value: string) { this.setAttribute("id", value); }
  get className(): string { return this.getAttribute("class") ?? ""; }
  set className(value: string) { this.setAttribute("class", value); }
  get popover(): string | null { return this.getAttribute("popover"); }
  set popover(value: string | null) { if (value === null) this.removeAttribute("popover"); else this.setAttribute("popover", value); }
  override removeAttribute(name: string): void {
    if (name === "popover") this.hidePopover();
    super.removeAttribute(name);
  }
  toggleAttribute(name: string, on: boolean): void { if (on) this.setAttribute(name, ""); else this.removeAttribute(name); }
  get inert(): boolean { return this.hasAttribute("inert"); }
  set inert(on: boolean) { this.toggleAttribute("inert", on); }
  get disabled(): boolean { return this.hasAttribute("disabled"); }
  set disabled(on: boolean) { this.toggleAttribute("disabled", on); }
  /** What a form holds, and whether a browser would let it go: only that nothing required is empty. */
  get elements(): Item[] { return [...this.inside()].filter((at) => /^(?:input|select|textarea|button)$/.test(at.localName)); }
  checkValidity(): boolean { return !this.required || this.value !== ""; }
  reportValidity(): boolean { if (!this.checkValidity()) this.focus(); return this.checkValidity(); }
  get required(): boolean { return this.hasAttribute("required"); }
  get open(): boolean { return this.hasAttribute("open"); }
  set open(on: boolean) {
    if (on === this.open) return;
    this.toggleAttribute("open", on);
    if (this.localName === "details") queueMicrotask(() => this.dispatchEvent(new Event("toggle")));
  }
  get name(): string { return this.getAttribute("name") ?? ""; }
  set name(value: string) { this.setAttribute("name", value); if (this.#checked) this.checked = true; }
  get type(): string { return this.getAttribute("type") ?? ""; }
  get form(): Item | null { return this.closest("form"); }
  get defaultChecked(): boolean { return this.hasAttribute("checked"); }
  get checked(): boolean { return this.#checked; }
  /** One choice in a group: the radio buttons of one name, in one form or outside all of them. */
  set checked(on: boolean) {
    if (on && this.type === "radio") for (const other of this.group()) other.#checked = false;
    this.#checked = on;
  }
  group(): Item[] { return [...(this.getRootNode() as unknown as Item).inside()].filter((at) => at.type === "radio" && at.name === this.name && at.form === this.form); }
  get parentElement(): Item | null { return this.parentNode; }
  get tabIndex(): number {
    const written = this.getAttribute("tabindex");
    return written !== null ? Number(written) : /^(?:button|input|select|textarea|summary)$/.test(this.localName) || this.hasAttribute("href") ? 0 : -1;
  }
  set tabIndex(value: number) { this.setAttribute("tabindex", String(value)); }
  get isConnected(): boolean { return this.localName === "#document" || (this.parentNode?.isConnected ?? false); }

  get textContent(): string { return this.nodes.map((node) => (typeof node === "string" ? node : node.textContent)).join(""); }
  set textContent(text: string) { this.replaceChildren(text); }
  append(...nodes: (Item | string)[]): void { for (const node of nodes) this.#add(node, this.nodes.length); }
  prepend(...nodes: Item[]): void { for (const node of nodes.toReversed()) this.#add(node, 0); }
  after(node: Item): void { const { parentNode } = this; parentNode!.#add(node, parentNode!.nodes.indexOf(this) + 1); }
  #add(node: Item | string, at: number): void {
    if (node instanceof Item) {
      if (node.contains(this)) throw new Error(`${node.is} cannot be put inside itself`); // every walk upwards relies on this
      node.remove();
      node.parentNode = this;
      node.parent = this;
    }
    this.nodes.splice(at, 0, node);
  }
  remove(): void {
    if (!this.parentNode) return;
    if (this.page.active && this.contains(this.page.active)) this.page.active = undefined;
    for (const modal of this.page.modals.filter((at) => this.contains(at))) {
      modal.#modal = false; // a browser takes it off the page with its part of it
      this.page.modals.splice(this.page.modals.indexOf(modal), 1);
    }
    if (this.isConnected) for (const hear of this.page.document.observers) hear(TAKEN_OUT, this);
    this.parentNode.nodes.splice(this.parentNode.nodes.indexOf(this), 1);
    this.parentNode = null;
    this.parent = undefined;
  }
  replaceChildren(...nodes: (Item | string)[]): void {
    for (const node of [...this.nodes]) if (node instanceof Item) node.remove();
    this.nodes.length = 0;
    this.append(...nodes);
  }
  cloneNode(): Item {
    return this.page.read(this.outer)[0]!;
  }
  isEqualNode(other: Item): boolean { return this.outer === other.outer; }
  get outer(): string {
    const all = ["class", "id", "role", "data-xpui-lit"].flatMap((name) => (this.hasAttribute(name) ? [` ${name}="${this.getAttribute(name)}"`] : []));
    if (VOID.test(this.localName)) return `<${this.localName}${all.join("")}>`;
    return `<${this.localName}${all.join("")}>${this.nodes.map((node) => (typeof node === "string" ? node : node.outer)).join("")}</${this.localName}>`;
  }

  contains(other: Item | null): boolean { return other !== null && (other === this || this.contains(other.parentNode)); }
  override getRootNode(): FakeElement { return this.isConnected ? (this.page.document as unknown as FakeElement) : (this.parentNode?.getRootNode() ?? this); }
  *inside(): Generator<Item> { for (const node of this.nodes) if (node instanceof Item) { yield node; yield* node.inside(); } }

  matches(selector: string): boolean {
    return selector.split(/,(?![^(]*\))/).some((one) => {
      const parts = one.trim().split(/\s+(?![^(\[]*[)\]])/);
      if (!this.#is(parts.pop()!)) return false;
      let at = this.parentNode;
      for (const part of parts.reverse()) {
        while (at && !at.#is(part)) at = at.parentNode;
        if (!at) return false;
        at = at.parentNode;
      }
      return true;
    });
  }
  #is(part: string): boolean {
    const { page } = this;
    return [...part.matchAll(/:(not|is)\((.*)\)|:([\w-]+)|\[([\w-]+)(?:="([^"]*)")?\]|\.([\w-]+)|#([\w-]+)|([\w-]+)/g)].every(([, list, inner, state, name, value, klass, id, tag]) => {
      if (list) return this.matches(inner!) === (list === "is");
      if (state === "disabled") return this.hasAttribute("disabled");
      if (state === "popover-open") return this.#open;
      if (state === "modal") return this.#modal;
      if (state === "enabled") return !this.hasAttribute("disabled");
      if (state === "checked") return this.checked;
      if (state === "target") return this.id !== "" && page.hash === `#${this.id}`;
      if (state === "focus-within") return this.contains(page.active ?? null);
      if (state === "focus-visible") return page.active === this && page.byKey;
      if (state) return page.active === this;
      if (name) return value === undefined ? this.hasAttribute(name) : this.getAttribute(name) === value;
      if (klass) return this.className.split(/\s+/).includes(klass);
      return id ? this.id === id : this.localName === tag;
    });
  }
  override closest(selector: string): Item | null { return this.matches(selector) ? this : (this.parentNode?.closest(selector) ?? null); }
  override querySelector(selector: string): Item | null { return this.querySelectorAll(selector)[0] ?? null; }
  querySelectorAll(selector: string): Item[] { return [...this.inside()].filter((at) => at.matches(selector)); }
  getElementById(id: string): Item | null { return this.querySelector(`[id="${id}"]`); }

  checkVisibility(): boolean {
    const isShown = this.localName === "dialog" ? this.open || this.#open : !this.hasAttribute("popover") || this.#open;
    return this.isConnected && !this.hasAttribute("hidden") && isShown && (this.parentNode === null || this.parentNode.checkVisibility());
  }
  /** Off limits for the focus: switched off, or on the page around a modal dialog. */
  get isInert(): boolean {
    const modal = this.page.modals.at(-1);
    return this.closest("[inert]") !== null || (modal !== undefined && !modal.contains(this));
  }
  #focusInto(): void {
    const all = [...this.inside()];
    const first = all.find((at) => at.hasAttribute("autofocus") && at.checkVisibility()) ?? all.find((at) => at.tabIndex >= 0 && !at.hasAttribute("disabled") && at.checkVisibility());
    if (first) first.focus();
    else if (!this.isInert) this.page.active = this;
  }
  showModal(): void {
    if (this.open || this.#open || !this.isConnected) throw new Error("InvalidStateError");
    this.setAttribute("open", "");
    this.#modal = true;
    this.#before = this.page.active;
    this.page.modals.push(this);
    if (this.page.active && this.page.active.isInert) this.page.active = undefined;
    this.#focusInto();
  }
  close(): void {
    if (!this.open) return;
    this.removeAttribute("open");
    if (this.#modal) {
      this.#modal = false;
      this.page.modals.splice(this.page.modals.indexOf(this), 1);
      if (this.page.active && this.contains(this.page.active)) this.page.active = undefined;
      const before = this.#before;
      this.#before = undefined;
      before?.focus();
    }
    queueMicrotask(() => this.dispatchEvent(new Event("close")));
  }
  /** Of a form: it tells first, and puts its fields back after that. */
  reset(): void {
    this.dispatchEvent(new Event("reset", { bubbles: true }));
    for (const at of this.inside()) if (at.type === "radio") at.#checked = at.defaultChecked;
  }
  showPopover(): void {
    if (this.#open || this.open || !this.isConnected || !this.hasAttribute("popover")) throw new Error("InvalidStateError");
    this.dispatchEvent(new Event("beforetoggle"));
    this.#open = true;
    if (this.localName === "dialog" && !this.isInert) this.#focusInto(); // a browser does that for a dialog
    queueMicrotask(() => this.dispatchEvent(new Event("toggle")));
  }
  hidePopover(): void {
    if (!this.#open) return;
    this.#open = false;
    if (this.page.active && this.contains(this.page.active)) this.page.active = undefined;
  }
  getClientRects(): object[] { return this.checkVisibility() ? [{}] : []; }
  getBoundingClientRect(): object {
    const { left, top, width, height } = { ...this.box, ...(this.#open && { left: parseFloat(this.#style("left")), top: parseFloat(this.#style("top")) }) };
    return { left, top, width, height, right: left + width, bottom: top + height };
  }
  #style(name: string): string { return (this.style as unknown as Record<string, string>)[name]!; }
  get offsetWidth(): number { return this.box.width; }
  get offsetHeight(): number { return this.box.height; }
  get offsetLeft(): number { return this.box.left; }
  get offsetTop(): number { return this.box.top; }
  get scrollHeight(): number { return this.box.height; }
  get clientHeight(): number { return this.box.height; }
  getAnimations(): object[] { return []; }
  scrollIntoView(): void {}
  scrollLeft = 0;
  get clientWidth(): number { return this.box.width; }
  scrollTo({ left }: { left: number }): void { this.scrollLeft = Math.max(0, left); }
  setPointerCapture(pointer: number): void { this.captured = pointer; }
  hasPointerCapture(): boolean { return false; }
  releasePointerCapture(): void {}
  select(): void { this.page.selected = this; }
  click(): void { if (!this.disabled) this.page.clickOn(this, 0); }
  /** What the piece has captured: from then on the pointer is its, wherever it is. */
  captured: number | undefined;
  /** What a browser does after a click that nobody has prevented. */
  activate(): void {
    const summary = this.closest("summary");
    if (summary?.parentNode?.localName === "details") summary.parentNode.open = !summary.parentNode.open;
    const input = this.type === "radio" ? this : (this.closest("label")?.querySelector("input") ?? undefined);
    if (input?.type === "radio" && input !== this) return input.click();
    if (input?.type === "radio" && !input.checked) {
      input.checked = true;
      for (const type of ["input", "change"]) input.dispatchEvent(new Event(type, { bubbles: true }));
    }
    const form = this.closest("form");
    if (this.localName !== "button" || this.getAttribute("type") !== "submit" || this.disabled || !form) return;
    const isFree = form.dispatchEvent(new Event("submit", { bubbles: true, cancelable: true }));
    if (isFree && form.getAttribute("method") === "dialog") this.closest("dialog")?.close();
  }

  focus(): void {
    if (this.page.active === this || this.isInert || !this.checkVisibility() || this.hasAttribute("disabled") || (this.tabIndex < 0 && !this.hasAttribute("tabindex"))) return;
    this.page.active?.blur();
    this.page.active = this;
    this.dispatchEvent(new Event("focus"));
    this.dispatchEvent(new Event("focusin", { bubbles: true }));
  }
  blur(): void {
    if (this.page.active !== this) return;
    this.page.active = undefined;
    this.dispatchEvent(new Event("blur"));
    this.dispatchEvent(new Event("focusout", { bubbles: true }));
  }

  override addEventListener(type: string, run: never, { signal, capture = false }: { signal?: AbortSignal; capture?: boolean } = {}): void {
    if (signal?.aborted || this.listeners.some((one) => one.run === run && one.type === type && one.capture === capture)) return;
    const one: Listener = { type, run, capture };
    this.listeners.push(one);
    signal?.addEventListener("abort", () => this.listeners.splice(this.listeners.indexOf(one), 1));
  }
  override dispatchEvent(event: Event): boolean {
    const path: Item[] = [];
    for (let at: Item | null = this; at; at = at.parentNode) path.push(at);
    if (path.at(-1) === this.page.document) path.push(this.page.window);
    let stopped = false;
    let current: Item = this;
    const fixed = { target: () => this, currentTarget: () => current, composedPath: () => () => path, stopPropagation: () => () => void (stopped = true), stopImmediatePropagation: () => () => void (stopped = true) };
    for (const [name, get] of Object.entries(fixed)) Object.defineProperty(event, name, { get, configurable: true });
    const tell = (at: Item, capture: boolean): void => {
      current = at;
      for (const one of [...at.listeners]) if (!stopped && one.type === event.type && one.capture === capture) one.run(event);
    };
    if (this.page.nested >= MOST_NESTED) throw new Error(`"${event.type}" on ${this.is}: ${MOST_NESTED} events inside each other, so they set each other off`);
    this.page.nested++;
    try {
      for (const at of path.toReversed()) tell(at, true);
      for (const at of event.bubbles ? path : [this]) tell(at, false);
    } finally {
      this.page.nested--;
    }
    return !event.defaultPrevented;
  }
}

export interface Page extends FakePage {
  readonly document: Item;
  readonly window: Item;
  readonly body: Item;
  active: Item | undefined;
  selected: Item | undefined;
  /** The keyboard was used last, so what has the focus shows it. */
  byKey: boolean;
  /** What the clipboard took. `refuses` makes it say no. */
  readonly clipboard: { text: string; refuses: boolean };
  /** A mouse and nothing else. `false` is a phone. */
  hasMouse(on: boolean): void;
  read(markup: string): Item[];
  /** A press of a key on what has the focus. It does what a browser does: Enter and Space click a button, Tab goes on. */
  press(key: string, more?: object): Event;
  /** A whole press of the mouse, or of a finger. */
  click(on: Item, pointerType?: "mouse" | "touch"): void;
  /** One event of a pointer, at a point of the page. */
  pointer(type: string, on: Item, more?: object): void;
  /** Where Tab goes, in order. */
  stops(): Item[];
  /** Observers of sizes that are running. */
  readonly watching: Set<{ told(entries: object[]): void }>;
  /** The end of the page's address, as in "#files". */
  hash: string;
  /** What the stylesheet would say for a custom property. */
  readonly computed: Map<string, string>;
  /** The modal dialogs that are open, the last one on top. */
  readonly modals: Item[];
  /** A click, and what the browser does after it. `detail` is 0 from the keyboard. */
  clickOn(on: Item, detail: number, more?: object): void;
  /** How many events are under way, one inside the other. */
  nested: number;
}

export function fakePage(): Page {
  const base = openPage();
  const page = { ...base, active: undefined, selected: undefined, byKey: false, nested: 0, clipboard: { text: "", refuses: false }, watching: new Set<object>(), modals: [], hash: "", computed: new Map([["--xpui-time-micro", "200ms"]]) } as unknown as { -readonly [Key in keyof Page]: Page[Key] };
  const query = (matches: boolean) => Object.assign(new EventTarget(), { matches });
  const [reduced, mouse] = [query(false), query(true)];
  const turn = (media: ReturnType<typeof query>, on: boolean): void => {
    media.matches = on;
    media.dispatchEvent(new Event("change"));
  };
  class Watcher {
    readonly told: (entries: object[]) => void;
    constructor(told: (entries: object[]) => void) { this.told = told; }
    observe(): void { page.watching.add(this); }
    disconnect(): void { page.watching.delete(this); }
  }

  /** Tells of attributes, a moment later as a browser does. */
  class Mutations {
    readonly told: () => void;
    private readonly on: [Item, (name: string, at: FakeElement) => void][] = [];
    constructor(told: () => void) { this.told = told; }
    /** The attributes of one element, or with `childList` what is taken out of the whole page. */
    observe(of: Item, { attributeFilter, childList }: { attributeFilter?: string[]; childList?: boolean }): void {
      const hear = (name: string, at: FakeElement): void => void ((childList ? name === TAKEN_OUT : at === of && attributeFilter!.includes(name)) && queueMicrotask(() => this.on.length > 0 && this.told()));
      this.on.push([of, hear]);
      of.observers.add(hear);
    }
    disconnect(): void { for (const [of, hear] of this.on.splice(0)) of.observers.delete(hear); }
  }

  const window = (page.window = new Item(page, "#window"));
  const page0 = (page.document = new Item(page, "#document"));
  hide(page0, { nodeType: 9, ownerDocument: page0, defaultView: window, createElement: (name: string) => new Item(page, name) });
  Object.defineProperty(page0, "activeElement", { get: () => page.active ?? page.body });
  hide(window, {
    nodeType: 0, ownerDocument: page0, document: page0, innerWidth: 1000, innerHeight: 800,
    visualViewport: Object.assign(new EventTarget(), { offsetLeft: 0, offsetTop: 0, width: 1000, height: 800, scale: 1 }),
    matchMedia: (asked: string) => (asked.includes("reduced") ? reduced : mouse),
    getComputedStyle: (of: Item) => ({
      color: "CanvasText",
      direction: of.closest("[dir]")?.getAttribute("dir") ?? "ltr",
      width: `${of.box.width}px`, height: `${of.box.height}px`, scrollMarginTop: "3px",
      getPropertyValue: (name: string) => page.computed.get(name) ?? "",
    }),
    ResizeObserver: Watcher, IntersectionObserver: Watcher, MutationObserver: Mutations,
    navigator: { clipboard: { writeText: async (text: string) => { if (page.clipboard.refuses) throw new Error("NotAllowedError"); page.clipboard.text = text; } } },
  });
  const html = new Item(page, "html");
  page.body = new Item(page, "body");
  page0.append(html);
  html.append(page.body);
  hide(page0, { documentElement: html, body: page.body });
  hide(html, { clientWidth: 1000, clientHeight: 800 });
  // before any test compares two elements: see `Item`. Without it the first one that fails would print the whole page without end
  for (const item of [page0, window, html, page.body]) if (Object.keys(item).join() !== "is") throw new Error(`${item.is} shows ${Object.keys(item).join(", ")}: only "is" may be seen`);
  page.prefersReduced = (on) => turn(reduced, on);
  page.hasMouse = (on) => turn(mouse, on);

  page.read = (markup) => {
    const top = new Item(page, "template");
    let at = top;
    for (const [, end, tag, rest, text] of markup.matchAll(/<(\/?)([\w-]+)((?:\s+[\w-]+(?:="[^"]*")?)*)\s*\/?>|([^<]+)/g)) {
      if (text !== undefined) at.append(unescape(text));
      else if (end) at = at.parentNode!;
      else {
        const given = [...rest!.matchAll(/([\w-]+)(?:="([^"]*)")?/g)].map(([, name, value = ""]) => [name, unescape(value)]);
        const item = new Item(page, tag!, Object.fromEntries(given) as Record<string, string>);
        at.append(item);
        if (!VOID.test(tag!)) at = item;
      }
    }
    return top.nodes.filter((node) => node instanceof Item);
  };

  const event = (type: string, { timeStamp, ...more }: { readonly timeStamp?: number; readonly [name: string]: unknown }): Event => {
    const made = Object.assign(new Event(type, { bubbles: !/^pointer(?:enter|leave)$/.test(type), cancelable: true, composed: true }), more);
    return timeStamp === undefined ? made : Object.defineProperty(made, "timeStamp", { value: timeStamp });
  };
  page.pointer = (type, on, more = {}) => void on.dispatchEvent(event(type, { pointerId: 1, pointerType: "mouse", isPrimary: true, button: 0, buttons: 1, clientX: 0, clientY: 0, ...more }));
  page.clickOn = (on, detail, more = {}) => {
    const click = event("click", { detail, clientX: 0, clientY: 0, ...more });
    if (on.dispatchEvent(click)) (on.closest("button") ?? on).activate();
  };
  page.click = (on, pointerType = "mouse") => {
    page.byKey = false;
    page.pointer("pointerdown", on, { pointerType });
    const taker = on.closest("button, input, [tabindex], [href]");
    if (pointerType === "mouse" && on.dispatchEvent(event("mousedown", {}))) taker ? taker.focus() : page.active?.blur();
    page.pointer("pointerup", on, { pointerType, buttons: 0 });
    if (pointerType === "touch") taker ? taker.focus() : page.active?.blur();
    if (on.isConnected && !on.closest("[disabled]")) page.clickOn(on, 1);
  };
  page.stops = () => [...page0.inside()].filter((at) => at.tabIndex >= 0 && !at.hasAttribute("disabled") && !at.isInert && at.checkVisibility());
  page.press = (key, more = {}) => {
    page.byKey = true;
    const on = page.active ?? page.body;
    const down = event("keydown", { key, repeat: false, isComposing: false, keyCode: 0, shiftKey: false, ctrlKey: false, metaKey: false, altKey: false, ...more });
    on.dispatchEvent(down);
    if (!down.defaultPrevented) {
      if (key === "Tab") {
        const all = [...page0.inside()];
        const stops = page.stops();
        const here = all.indexOf(page.active!);
        const next = (more as KeyboardEvent).shiftKey ? stops.findLast((at) => all.indexOf(at) < here) : stops.find((at) => all.indexOf(at) > here);
        if (next) next.focus();
        else page.active?.blur();
      }
      if ((key === "Enter" || key === " ") && (on.localName === "button" || (key === "Enter" && on.hasAttribute("href")))) page.clickOn(on, 0);
      const group = on.type === "radio" ? on.group().filter((at) => !at.disabled) : [];
      const way = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }[key];
      if (way && group.length > 0) {
        const next = group.at((group.indexOf(on) + way) % group.length)!;
        next.focus();
        next.click();
      }
      // Enter in a field answers with the form's first button that sends it
      if (key === "Enter" && on.localName === "input") [...(on.closest("form")?.inside() ?? [])].find((at) => at.getAttribute("type") === "submit")?.click();
    }
    (page.active ?? page.body).dispatchEvent(event("keyup", { key }));
    return down;
  };
  return page;
}
