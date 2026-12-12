import assert from "node:assert/strict";
import { beforeEach, test } from "node:test";
import { createLayer, onEscape, tabStays, type LayerOptions, type Reason } from "../src/behaviours/dismiss.ts";
import { ADRIFT } from "../src/behaviours/floating.ts";
import { Named } from "./support/page.ts";

/**
 * A page with a focus and with events that travel through it, down and up again. No layout and no browser: what a native
 * dialog and a real finger do is checked in a real one.
 */
class Item extends Named {
  readonly children: Item[] = [];
  readonly listeners: { type: string; run: (event: object) => void; capture: boolean }[] = [];
  readonly attributes = new Set<string>();
  readonly nodeType: number = 1;
  readonly localName: string;
  parentNode: Item | undefined;
  /** Of a shadow tree: what it hangs on, and whether it says what is in it. */
  host: Item | undefined;
  mode: string | undefined;
  activeElement: Item | undefined;
  /** Of a dialog. */
  open = false;
  #tabIndex: number;
  #made = false;
  type: string | undefined;
  name: string | undefined;

  constructor(localName: string, parent?: Item) {
    super();
    this.localName = localName;
    this.#tabIndex = ["button", "input", "select"].includes(localName) ? 0 : -1;
    parent?.children.push(this);
    this.parentNode = parent;
  }
  get tabIndex(): number {
    return this.#tabIndex;
  }
  set tabIndex(value: number) {
    this.#tabIndex = value;
    this.#made = true; // written down, it can take the focus
  }
  get ownerDocument(): Item {
    return page;
  }
  get isConnected(): boolean {
    return this === page || (this.parentNode?.isConnected ?? false);
  }
  getRootNode(): Item {
    return this.parentNode?.getRootNode() ?? this;
  }
  hasAttribute(name: string): boolean {
    return this.attributes.has(name);
  }
  /** Is it disabled, or is it a modal dialog? Those two are asked. */
  matches(selector: string): boolean {
    return selector === "dialog:modal" ? modal.includes(this) : this.attributes.has("disabled");
  }
  closest(selector: string): Item | null {
    const found = selector.split(", ").some((one) => one === this.localName || (one.startsWith("[") && this.attributes.has(one.slice(1, -1))));
    return found ? this : (this.parentNode?.closest(selector) ?? null);
  }
  checkVisibility(): boolean {
    return !this.attributes.has("hidden") && (this.parentNode?.checkVisibility() ?? true);
  }
  isIn(other: Item): boolean {
    return this === other || (this.parentNode?.isIn(other) ?? false);
  }
  showModal(): void {
    this.open = true;
    this.attributes.delete("hidden");
    modal.push(this);
    before.set(this, active);
    const [first = this] = this.children.filter(({ tabIndex }) => tabIndex === 0);
    active = first;
    fire(first, "focusin");
  }
  /** As a browser does it: what had the focus gets it back, if it can take it. The event comes later: `fire` it. */
  close(): void {
    this.open = false;
    this.attributes.add("hidden");
    modal.splice(modal.indexOf(this), 1);
    active = body;
    before.get(this)?.focus();
  }
  getBoundingClientRect() {
    return { left: 100, top: 100, right: 300, bottom: 300 };
  }
  remove(): void {
    this.parentNode!.children.splice(this.parentNode!.children.indexOf(this), 1);
    this.parentNode = undefined;
  }
  focus(): void {
    const reached = modal.length === 0 || this.isIn(modal.at(-1)!);
    const takes = this.tabIndex === 0 || this.attributes.has("tabindex") || this.#made;
    if (active === this || !reached || !takes || this.matches("") || !this.checkVisibility()) return;
    active = this;
    fire(this, "focusin");
  }
  blur(): void {
    if (active === this) active = body;
  }
  override addEventListener(type: string, run: (event: object) => void, { signal, capture = false }: { signal?: AbortSignal; capture?: boolean } = {}): void {
    if (this.listeners.some((one) => one.run === run && one.type === type)) return;
    const one = { type, run, capture };
    this.listeners.push(one);
    signal?.addEventListener("abort", () => this.listeners.splice(this.listeners.indexOf(one), 1));
  }
}

let page: Item & { defaultView?: Item & { frameElement?: object }; body?: Item };
let body: Item;
let modal: Item[];
let before: Map<Item, Item>;
let active: Item;
let log: string[];

/** Told to itself alone, unlike the `cancel` of a file picker. */
const staysThere = (type: string, target: Item): boolean => ["beforetoggle", "toggle", "close", ADRIFT].includes(type) || (type === "cancel" && target.localName === "dialog");

function fire(target: Item, type: string, more: object = {}) {
  const path: Item[] = [];
  for (let at: Item | undefined = target; at; at = at.parentNode) path.push(at);
  if (path.at(-1) === page) path.push(page.defaultView!);
  const event = { type, target, currentTarget: target, defaultPrevented: false, composedPath: () => [...path], preventDefault: () => void (event.defaultPrevented = true), ...more };
  const tell = (at: Item, capture: boolean): void => {
    event.currentTarget = at;
    for (const one of [...at.listeners]) if (one.type === type && one.capture === capture) one.run(event);
  };
  for (const at of [...path].reverse()) tell(at, true);
  for (const at of staysThere(type, target) ? [target] : path) tell(at, false);
  return event;
}

const key = (name: string, more: object = {}) => fire(active, "keydown", { key: name, repeat: false, isComposing: false, keyCode: 0, ...more });
const pointer = (type: string, target: Item, more: object = {}) => fire(target, type, { isPrimary: true, pointerId: 1, pointerType: "mouse", clientX: 5, clientY: 5, ...more });
const finger = { pointerType: "touch", pointerId: 7 };
const waiting = (): number => page.listeners.length + page.defaultView!.listeners.length;

beforeEach(() => {
  page = new Item("document");
  body = new Item("body", page);
  active = body;
  modal = [];
  before = new Map();
  log = [];
  Object.defineProperties(page, { activeElement: { get: () => active }, body: { value: body }, defaultView: { value: new Item("window") } });
});

/** Something that opens. `stays`: it does not close when it is asked. `opener: null`: nothing on the page opens it. */
function thing(name: string, { parent = body, create = createLayer, opener: given, tag = "div", stays = false, ...options }: Partial<LayerOptions> & { parent?: Item; create?: typeof createLayer; opener?: Item | null; tag?: string; stays?: boolean } = {}) {
  const opener = given ?? (given === null ? undefined! : new Item("button", parent));
  const panel = new Item(tag, parent);
  const life = new AbortController();
  const layer = create(
    { panel: panel as unknown as HTMLElement, opener: opener as unknown as HTMLElement, signal: life.signal },
    {
      close(reason: Reason) {
        log.push(`${name} ${reason}`);
        if (!stays) layer.closed();
      },
      ...options,
    },
  );
  return { panel, opener, life, layer, open: () => layer.open(), closed: () => layer.closed(), row: (what = "button") => new Item(what, panel) };
}

test("Escape closes the topmost, once however long it is held, and takes the key from the browser", () => {
  const dialog = thing("dialog", { tag: "dialog" });
  const menu = thing("menu", { parent: dialog.panel });
  dialog.open();
  menu.open();
  assert.deepEqual([dialog.layer.isTop, menu.layer.isTop], [false, true]);
  assert.equal(key("Escape").defaultPrevented, true);
  assert.equal(key("Escape", { repeat: true }).defaultPrevented, true);
  assert.deepEqual(log, ["menu escape"]);
  assert.equal(dialog.layer.isOpen, true);
  key("Escape");
  assert.deepEqual(log, ["menu escape", "dialog escape"]);
  assert.equal(key("Escape").defaultPrevented, false);
});

test("Escape is left alone while an input method composes, and when something inside has used it", () => {
  thing("menu").open();
  assert.equal(key("Escape", { isComposing: true }).defaultPrevented, false);
  key("Escape", { keyCode: 229 });
  active.addEventListener("keydown", (event) => (event as Event).preventDefault());
  key("Escape");
  assert.deepEqual(log, []);
});

test("a dialog that the browser wants to close asks the topmost first, and a file picker in it is not that", () => {
  const dialog = thing("dialog", { tag: "dialog" });
  const menu = thing("menu", { parent: dialog.panel });
  dialog.open();
  menu.open();
  assert.equal(fire(dialog.panel, "cancel").defaultPrevented, true);
  assert.deepEqual(log, ["menu escape"]);
  fire(dialog.row("input"), "cancel");
  assert.deepEqual(log, ["menu escape"]);
});

test("a modal dialog that is not ours, opened inside one of ours, has its own Escape", () => {
  const ours = thing("ours", { tag: "dialog" });
  ours.open();
  const theirs = new Item("dialog", ours.panel);
  const button = new Item("button", theirs);
  theirs.showModal();
  assert.equal(active, button);
  assert.equal(key("Escape").defaultPrevented, false);
  assert.deepEqual(log, []);
  // and a menu of ours in there is above it
  thing("menu", { parent: theirs, focus: "opener" }).open();
  assert.equal(key("Escape").defaultPrevented, true);
  assert.deepEqual(log, ["menu escape"]);
});

test("a native dialog that is not ours, below a menu of ours, stays open too", () => {
  const foreign = new Item("dialog", body);
  thing("menu", { parent: foreign }).open();
  assert.equal(fire(foreign, "cancel").defaultPrevented, true);
  assert.deepEqual(log, ["menu escape"]);
});

test("opening one closes every one it does not stand in", () => {
  const dialog = thing("dialog", { tag: "dialog" });
  const menu = thing("menu", { parent: dialog.panel });
  const second = thing("second", { parent: dialog.panel });
  const far = thing("far");
  dialog.open();
  menu.open();
  second.open();
  assert.deepEqual(log, ["menu other"]);
  far.open();
  assert.deepEqual(log, ["menu other", "second other", "dialog other"]);
  assert.equal(far.layer.isTop, true);
});

test("one that closes takes along what stands in it", () => {
  const dialog = thing("dialog", { tag: "dialog" });
  const menu = thing("menu", { parent: dialog.panel });
  const under = thing("under", { parent: menu.panel });
  for (const one of [dialog, menu, under]) one.open();
  dialog.closed();
  assert.deepEqual(log, ["menu other", "under other"]);
  assert.equal(active, dialog.opener);
  assert.equal(waiting(), 0);
});

test("two separately loaded copies of this file know of each other", async () => {
  const again = new URL("../src/behaviours/dismiss.ts?again", import.meta.url).href;
  const other = (await import(again)) as { createLayer: typeof createLayer };
  assert.notEqual(other.createLayer, createLayer);
  const dialog = thing("dialog", { tag: "dialog" });
  const menu = thing("menu", { parent: dialog.panel, create: other.createLayer });
  const far = thing("far", { create: other.createLayer });
  dialog.open();
  menu.open();
  key("Escape");
  assert.deepEqual(log, ["menu escape"]);
  menu.open();
  pointer("pointerdown", dialog.row());
  assert.deepEqual(log, ["menu escape", "menu outside"]);
  far.open();
  assert.deepEqual(log.slice(2), ["dialog other"]);
  // the copy whose code runs the stack may end while another's panel is open
  dialog.life.abort();
  key("Escape");
  assert.deepEqual(log.slice(3), ["far escape"]);
});

test("a press outside closes, on the opener or in the panel it does not, and nobody takes the press away", () => {
  const select = thing("select");
  select.open();
  pointer("pointerdown", select.row());
  pointer("pointerdown", select.opener);
  assert.deepEqual(log, []);
  assert.equal(pointer("pointerdown", body).defaultPrevented, false);
  assert.deepEqual(log, ["select outside"]);
});

test("a frame around the control counts as the opener, and the focus goes back to the part that had it", () => {
  const frame = new Item("span", body);
  const input = new Item("input", frame);
  const button = new Item("button", frame);
  const picker = thing("picker", { opener: frame });
  const day = picker.row();
  button.focus();
  picker.open();
  assert.equal(active, day);
  pointer("pointerdown", input);
  assert.deepEqual(log, []);
  key("Escape");
  assert.equal(active, button);
});

test("a press beside a menu closes the menu, and the next one the dialog around it", () => {
  const dialog = thing("dialog", { tag: "dialog" });
  const menu = thing("menu", { parent: dialog.panel });
  dialog.open();
  menu.open();
  pointer("pointerdown", dialog.panel); // the dim page: a dialog's own, but outside its box
  assert.deepEqual(log, ["menu outside"]);
  pointer("pointerdown", dialog.panel, { clientX: 200, clientY: 200 });
  assert.deepEqual(log, ["menu outside"]);
  pointer("pointerdown", dialog.panel);
  assert.deepEqual(log, ["menu outside", "dialog outside"]);
});

test("two open panels in each other both close when the press is beside both", () => {
  const menu = thing("menu");
  const under = thing("under", { parent: menu.panel });
  menu.open();
  under.open();
  pointer("pointerdown", body);
  assert.deepEqual(log, ["under outside", "menu outside"]);
});

test("what has to be answered closes neither by a press nor when the focus goes", () => {
  const dialog = thing("dialog", { outside: false });
  dialog.open();
  pointer("pointerdown", body);
  new Item("button", body).focus();
  assert.deepEqual(log, []);
  key("Escape");
  assert.deepEqual(log, ["dialog escape"]);
});

test("a finger counts when it comes up, its click goes first, and a scroll is not a press", (t) => {
  t.mock.timers.enable({ apis: ["setTimeout"] });
  const select = thing("select");
  select.open();
  pointer("pointerdown", body, finger);
  pointer("pointercancel", body, finger);
  t.mock.timers.tick(1000);
  assert.deepEqual(log, []);
  pointer("pointerdown", body, finger);
  t.mock.timers.tick(1000);
  pointer("pointerup", body, finger);
  assert.deepEqual(log, [], "not before its click");
  fire(body, "click");
  assert.deepEqual(log, ["select outside"]);
  select.open();
  pointer("pointerdown", body, finger);
  pointer("pointerup", body, finger);
  t.mock.timers.tick(100); // an iPhone sends no click for a press on nothing
  assert.deepEqual(log, ["select outside", "select outside"]);
});

test("a finger's press does not reach a panel that opened since", (t) => {
  t.mock.timers.enable({ apis: ["setTimeout"] });
  const select = thing("select");
  select.open();
  pointer("pointerdown", body, finger);
  pointer("pointerup", body, finger);
  select.closed();
  select.open();
  t.mock.timers.tick(1000);
  assert.deepEqual([log, select.layer.isOpen], [[], true]);
});

test("the focus goes to autofocus, else to the first control that takes it, else to the panel", () => {
  const plain = thing("plain");
  plain.open();
  assert.equal(active, plain.panel);
  assert.equal(plain.panel.tabIndex, -1);

  const some = thing("some");
  some.row().attributes.add("disabled");
  some.row().attributes.add("hidden");
  const first = some.row();
  some.open();
  assert.equal(active, first);
  const chosen = some.row();
  chosen.attributes.add("autofocus");
  some.closed();
  some.open();
  assert.equal(active, chosen);
});

test("with the focus on the opener it stays there, also while a row is pressed", () => {
  const search = thing("search", { focus: "opener" });
  const row = search.row();
  search.opener.focus();
  search.open();
  assert.equal(active, search.opener);
  assert.equal(fire(row, "mousedown").defaultPrevented, true);
  row.focus();
  assert.deepEqual(log, []);
});

test("the focus that moves on closes it, and stays where the visitor put it", () => {
  const menu = thing("menu");
  const elsewhere = new Item("input", body);
  menu.row();
  menu.open();
  elsewhere.focus();
  assert.deepEqual(log, ["menu left"]);
  assert.equal(active, elsewhere);
});

test("a press in an iframe closes it: only the focus tells", () => {
  thing("menu").open();
  active = new Item("iframe", body);
  fire(page.defaultView!, "blur");
  assert.deepEqual(log, ["menu left"]);
});

test("the focus comes back when it was lost with the panel, but not after a press on nothing", (t) => {
  t.mock.timers.enable({ apis: ["setTimeout"] });
  const menu = thing("menu");
  menu.open();
  active = body;
  key("Escape");
  assert.equal(active, menu.opener);
  menu.open();
  pointer("pointerdown", body, finger);
  active = body; // the browser, between the finger and its click
  pointer("pointerup", body, finger);
  fire(body, "click");
  assert.deepEqual(log, ["menu escape", "menu outside"]);
  assert.equal(active, body);
});

test("an opener that is gone: the panel asks, and the focus goes to the dialog around it or nowhere", () => {
  const dialog = thing("dialog", { tag: "dialog" });
  const first = dialog.row();
  const menu = thing("menu", { parent: dialog.panel });
  menu.row();
  dialog.open();
  menu.open();
  menu.opener.remove();
  fire(menu.panel, ADRIFT);
  assert.deepEqual(log, ["menu left"]);
  assert.equal(active, first);
  dialog.opener.remove();
  dialog.closed();
  assert.equal(active, first);
});

test("a row that goes away with its menu open in a popover: the focus stays in the popover", () => {
  const list = thing("list");
  const gone = new Item("button", list.panel);
  const rest = list.row();
  list.opener.focus();
  list.open();
  gone.focus();
  const menu = thing("menu", { parent: list.panel, opener: gone });
  menu.row();
  menu.open();
  gone.remove();
  key("Escape");
  assert.equal(active, rest);
  assert.equal(list.layer.isOpen, true);
});

test("two dialogs that open each other do not pile up what they remember", () => {
  const one = thing("one", { opener: null });
  const two = thing("two", { opener: null });
  one.row();
  two.row();
  const start = new Item("button", body);
  start.focus();
  for (let i = 0; i < 20; i++) (i % 2 ? two : one).open();
  const { homes } = shared().open[0] as { homes(): unknown[] };
  assert.ok(homes().length <= 3, `${homes().length}`);
  one.panel.attributes.add("hidden");
  key("Escape");
  assert.equal(active, start);
});

test("without an opener the focus goes back to what had it", () => {
  const before = new Item("input", body);
  before.focus();
  const life = new AbortController();
  const panel = new Item("dialog", body);
  const layer = createLayer({ panel: panel as unknown as HTMLElement, signal: life.signal }, { close: () => layer.closed() });
  layer.open();
  assert.equal(active, panel);
  key("Escape");
  assert.equal(active, before);
});

test("Tab goes round in a trap, radio buttons of a group count as one, and from outside it goes in", () => {
  const dialog = thing("dialog", { trap: tabStays });
  const first = dialog.row();
  const radios = [dialog.row("input"), dialog.row("input")];
  for (const radio of radios) Object.assign(radio, { type: "radio", name: "size" });
  dialog.open();
  assert.equal(key("Tab").defaultPrevented, false);
  assert.equal(key("Tab", { shiftKey: true }).defaultPrevented, true);
  assert.equal(active, radios[1]);
  radios[0]!.focus();
  key("Tab");
  assert.equal(active, first);
  active = body;
  key("Tab");
  assert.equal(active, first);
});

test("opening again while it closes, and twice, works", () => {
  const menu = thing("menu");
  menu.open();
  menu.closed();
  menu.open();
  menu.open();
  assert.equal(menu.layer.isOpen, true);
  key("Escape");
  key("Escape");
  assert.deepEqual(log, ["menu escape"]);
  menu.closed();
  assert.equal(menu.layer.isOpen, false);
});

test("one that does not close when asked is asked again", () => {
  const form = thing("form", { stays: true });
  form.open();
  key("Escape");
  key("Escape");
  assert.deepEqual(log, ["form escape", "form escape"]);
  assert.equal(form.layer.isOpen, true);
});

test("mounted when its opener already has the focus and another is already open", () => {
  const first = thing("first");
  first.open();
  const opener = new Item("button", body);
  active = opener;
  const late = thing("late", { opener });
  late.row();
  late.open();
  assert.deepEqual(log, ["first other"]);
  assert.equal(late.layer.isTop, true);
  key("Escape");
  assert.equal(active, opener);
});

test("destroyed while open: the focus goes back, nothing listens, and it never opens again", () => {
  const menu = thing("menu");
  const mine = menu.panel.listeners;
  menu.open();
  assert.ok(waiting() > 0);
  menu.life.abort();
  assert.deepEqual([log, active, waiting(), mine.length], [[], menu.opener, 0, 0]);
  menu.open();
  assert.equal(menu.layer.isOpen, false);
});

test("nothing listens on the page while nothing is open, nor waits after a press", (t) => {
  t.mock.timers.enable({ apis: ["setTimeout"] });
  const menu = thing("menu");
  assert.equal(waiting(), 0);
  menu.open();
  pointer("pointerdown", body, finger);
  pointer("pointerup", body, finger);
  menu.closed();
  assert.equal(waiting(), 0);
  t.mock.timers.tick(1000);
  assert.deepEqual(log, []);
});

test("the focus goes back to a part of the opener that can take it, when the one that had it cannot", () => {
  const frame = new Item("span", body);
  const input = new Item("input", frame);
  const button = new Item("button", frame);
  const picker = thing("picker", { opener: frame });
  picker.row();
  button.focus();
  picker.open();
  button.attributes.add("disabled");
  key("Escape");
  assert.equal(active, input);
});

test("a menu row opens a dialog that has no opener: the focus ends at the menu's opener", () => {
  const menu = thing("menu");
  const under = thing("under", { parent: menu.panel });
  const row = under.row();
  menu.opener.focus();
  menu.open();
  under.open();
  assert.equal(active, row);
  const ask = thing("ask", { opener: null });
  const yes = ask.row();
  yes.attributes.add("autofocus");
  ask.open();
  assert.deepEqual(log, ["under other", "menu other"]);
  menu.panel.attributes.add("hidden");
  assert.equal(active, yes);
  key("Escape");
  assert.equal(active, menu.opener);
});

test("the same with a native dialog, which has the focus before anything is asked", () => {
  const menu = thing("menu");
  menu.row();
  menu.opener.focus();
  menu.open();
  const ask = thing("ask", { opener: null, tag: "dialog" });
  ask.row();
  fire(ask.panel, "beforetoggle", { newState: "open" });
  ask.panel.showModal();
  ask.open();
  menu.panel.attributes.add("hidden");
  ask.panel.close();
  ask.closed();
  assert.equal(active, menu.opener);
});

test("without an opener, what had the focus last time has no say", () => {
  const ask = thing("ask", { opener: null });
  const old = new Item("button", body);
  old.focus();
  fire(ask.panel, "beforetoggle", { newState: "open" });
  ask.open();
  key("Escape");
  fire(ask.panel, "beforetoggle", { newState: "closed" });
  assert.equal(active, old);
  active = body;
  fire(ask.panel, "beforetoggle", { newState: "open" });
  ask.open();
  key("Escape");
  assert.notEqual(active, old);
});

test("opened before it is shown, the focus still goes in, once", () => {
  const menu = thing("menu");
  const row = menu.row();
  menu.opener.focus();
  menu.panel.attributes.add("hidden");
  menu.open();
  assert.equal(active, menu.opener);
  assert.equal(menu.panel.attributes.has("tabindex"), false);
  menu.panel.attributes.delete("hidden");
  fire(menu.panel, "toggle", { newState: "open" });
  assert.equal(active, row);
  menu.opener.focus(); // moved on purpose: a toggle that comes late does not take it back
  fire(menu.panel, "toggle", { newState: "open" });
  assert.equal(active, menu.opener);
});

test("closed before the native dialog is, the focus still comes back, also to an opener that never had it", () => {
  const dialog = thing("dialog", { tag: "dialog" });
  dialog.row();
  dialog.panel.showModal();
  dialog.open();
  dialog.closed();
  assert.equal(active.isIn(dialog.panel), true, "nothing around it takes the focus yet");
  dialog.panel.close();
  fire(dialog.panel, "close");
  assert.equal(active, dialog.opener);
});

test("a dialog that the browser closes is noticed, and one that is open again is not closed by the old news", () => {
  const dialog = thing("dialog", { tag: "dialog" });
  dialog.row();
  dialog.panel.showModal();
  dialog.open();
  dialog.panel.close();
  dialog.closed();
  dialog.panel.showModal();
  dialog.open();
  fire(dialog.panel, "close"); // of the first time
  assert.equal(dialog.layer.isOpen, true);
  dialog.panel.close();
  fire(dialog.panel, "close");
  assert.equal(dialog.layer.isOpen, false);
});

test("a field in the panel can be used with the focus on the opener, and then it goes back there", () => {
  const search = thing("search", { focus: "opener" });
  const field = search.row("input");
  const choice = search.row("select");
  const option = new Item("option", choice);
  const text = new Item("b", new Item("div", search.panel));
  text.parentNode!.attributes.add("contenteditable");
  search.opener.focus();
  search.open();
  for (const at of [field, choice, option, text]) assert.equal(fire(at, "mousedown").defaultPrevented, false);
  field.focus();
  assert.deepEqual(log, []);
  key("Escape");
  assert.equal(active, search.opener);
});

test("one press is one question, also for one that stays open, and the next press is the next", (t) => {
  t.mock.timers.enable({ apis: ["setTimeout"] });
  const form = thing("form", { stays: true });
  const elsewhere = new Item("input", body);
  const other = new Item("input", body);
  form.open();
  pointer("pointerdown", elsewhere);
  elsewhere.focus(); // the browser, from the same press
  assert.deepEqual(log, ["form outside"]);
  pointer("pointerdown", other, finger);
  pointer("pointerup", other, finger);
  t.mock.timers.tick(100);
  other.focus(); // a page that waits for a second tap does it late
  assert.deepEqual(log, ["form outside", "form outside"]);
  key("Tab");
  elsewhere.focus();
  assert.deepEqual(log, ["form outside", "form outside", "form left"]);
});

test("a finger on a field outside is a press, and not a focus that moved on", () => {
  const menu = thing("menu");
  const field = new Item("input", body);
  menu.open();
  pointer("pointerdown", field, finger);
  pointer("pointerup", field, finger);
  field.focus(); // the browser, before the click
  fire(field, "click");
  assert.deepEqual(log, ["menu outside"]);
  assert.equal(active, field);
});

test("a press that never came up is none, and the next one counts for itself", (t) => {
  t.mock.timers.enable({ apis: ["setTimeout"] });
  const menu = thing("menu");
  menu.open();
  pointer("pointerdown", body, finger); // a dragged link in Safari: no end is told
  pointer("pointerdown", menu.row(), finger);
  pointer("pointerup", menu.row(), finger);
  t.mock.timers.tick(100);
  assert.deepEqual(log, []);
  pointer("pointerdown", body, finger);
  pointer("pointerup", body, finger);
  t.mock.timers.tick(100);
  assert.deepEqual(log, ["menu outside"]);
});

/** A dialog of a page that asks "discard changes?" whenever it is about to close, opened by a shortcut from a field. */
function changes(order: "dialog first" | "layer first") {
  const field = new Item("input", body);
  field.focus();
  const panel = new Item("dialog", body);
  const save = new Item("button", panel);
  const opener = new Item("button", body);
  let questions = 0;
  const shut = (): void => {
    questions++;
    for (const step of order === "dialog first" ? [() => panel.close(), () => layer.closed()] : [() => layer.closed(), () => panel.close()]) step();
    fire(panel, "close");
  };
  const layer = createLayer({ panel: panel as unknown as HTMLElement, opener: opener as unknown as HTMLElement, signal: new AbortController().signal }, { close: shut });
  fire(panel, "beforetoggle");
  panel.showModal();
  layer.open();
  return { field, panel, save, layer, shut, questions: () => questions };
}

const ways: Readonly<Record<string, (one: ReturnType<typeof changes>) => void>> = {
  Escape: () => key("Escape"),
  "a press outside": ({ panel }) => pointer("pointerdown", panel),
  "a button that calls close": ({ save, shut }) => {
    pointer("pointerdown", save);
    shut();
  },
  "the browser, as for the back gesture": ({ panel }) => fire(panel, "cancel"),
  "the browser, when it does not take no for an answer": ({ panel }) => fire(panel, "cancel", { preventDefault() {} }),
};
for (const order of ["dialog first", "layer first"] as const) {
  for (const [name, close] of Object.entries(ways)) {
    test(`"discard changes?" is asked exactly once: ${name}, ${order}`, () => {
      const one = changes(order);
      close(one);
      assert.deepEqual([one.questions(), one.layer.isOpen, one.panel.open], [1, false, false]);
      assert.equal(active, one.field);
      one.save.focus();
      new Item("input", body).focus();
      assert.equal(one.questions(), 1);
    });
  }
}

test("a dialog that has been closed without anyone asking is not asked about afterwards", () => {
  const { panel, layer, questions } = changes("dialog first");
  panel.close(); // a form with method=dialog
  fire(panel, "close");
  assert.deepEqual([questions(), layer.isOpen], [0, false]);
});

test("a second finger is not a press", () => {
  thing("menu").open();
  pointer("pointerdown", body, { isPrimary: false });
  assert.deepEqual(log, []);
});

test("the focus goes back without scrolling under a press, and with it for a key", () => {
  const menu = thing("menu");
  const given: unknown[] = [];
  menu.row();
  menu.opener.focus = function (this: Item, options?: unknown) {
    given.push(options);
    Item.prototype.focus.call(this);
  } as Item["focus"];
  for (const close of [() => key("Escape"), () => pointer("pointerdown", body), () => fire(menu.panel, ADRIFT)]) {
    menu.open();
    close();
  }
  assert.deepEqual(given, [{ preventScroll: false }, { preventScroll: true }, { preventScroll: true }]);
});

test("a tooltip's Escape comes before the menu's and the dialog's, and it closes neither of them by opening", () => {
  const dialog = thing("dialog", { tag: "dialog", outside: false });
  const menu = thing("menu", { parent: dialog.panel });
  menu.row();
  dialog.open();
  menu.open();
  const life = new AbortController();
  onEscape(new Item("div", dialog.panel) as unknown as HTMLElement, life.signal, () => {
    log.push("tooltip");
    life.abort();
  });
  assert.deepEqual(log, []);
  key("Escape", { isComposing: true });
  assert.equal(key("Escape", { repeat: true }).defaultPrevented, true); // still held from before
  assert.deepEqual(log, []);
  assert.equal(key("Escape").defaultPrevented, true);
  key("Escape", { repeat: true });
  assert.deepEqual(log, ["tooltip"]);
  key("Escape");
  key("Escape");
  assert.deepEqual(log, ["tooltip", "menu escape", "dialog escape"]);
  assert.equal(waiting(), 0);
});

test("in a closed shadow tree in another one, it does not close as it opens", () => {
  const closed = (parent: Item): Item => {
    const tree = new Item("#tree");
    return Object.assign(tree, { host: new Item("div", parent), mode: "closed" });
  };
  const outer = closed(body);
  const inner = closed(outer);
  const menu = thing("menu", { parent: inner });
  menu.row();
  menu.open();
  fire(outer.host!, "focusin"); // all that the page is told
  pointer("pointerdown", outer.host!);
  assert.deepEqual(log, []);
  pointer("pointerdown", body);
  assert.deepEqual(log, ["menu outside"]);
});

test("in a frame, a press on the page around it closes it, and going to another window does not", () => {
  thing("menu").open();
  let focused = false;
  page.defaultView!.frameElement = { ownerDocument: { hasFocus: () => focused } };
  fire(page.defaultView!, "blur");
  assert.deepEqual(log, []);
  focused = true;
  fire(page.defaultView!, "blur");
  assert.deepEqual(log, ["menu left"]);
});

/** What hangs on the document. Written out here and not taken from the source: it has to stay this for good. */
interface Shared {
  open: object[];
  add(layer: object): void;
  remove(layer: object): void;
}
const SHARED = Symbol.for("xpui.layers");
const shared = (): Shared => (page as unknown as Record<symbol, Shared>)[SHARED]!;

test("a layer of a later version, with fields nobody knows here, joins the stack of this one", () => {
  const dialog = thing("dialog", { tag: "dialog" });
  dialog.open();
  const opener = new Item("button", dialog.panel);
  const panel = new Item("div", dialog.panel);
  const later = { panel, opener, parent: shared().open[0], version: 9, rank: { of: "later" }, ask: (reason: Reason) => void (log.push(`later ${reason}`), shared().remove(later)) };
  shared().add(later);
  assert.equal(dialog.layer.isTop, false);
  key("Escape");
  const least = { panel, ask: (reason: Reason) => void (log.push(`least ${reason}`), shared().remove(least)) };
  shared().add(least);
  pointer("pointerdown", body);
  shared().add(least);
  thing("far").open();
  assert.deepEqual(log, ["later escape", "least outside", "least other", "dialog other"]);
});

test("a layer of this version joins the stack of a later one that came first", () => {
  const open: { panel: Item; ask(reason: Reason): void; trap?(event: object, panel: Item): void }[] = [];
  const told: string[] = [];
  (page as unknown as Record<symbol, object>)[SHARED] = {
    version: 9,
    open,
    add: (layer: (typeof open)[0]) => void (open.push(layer), told.push("add")),
    remove: (layer: (typeof open)[0]) => void (open.splice(open.indexOf(layer), 1), told.push("remove")),
    settings: { later: true },
  };
  const first = thing("first");
  const second = thing("second", { trap: tabStays });
  const row = second.row();
  first.open();
  second.open();
  assert.deepEqual([log, told, second.layer.isTop, first.layer.isOpen], [["first other"], ["add", "remove", "add"], true, false]);
  active = body;
  open[0]!.trap!({ preventDefault() {} }, second.panel);
  assert.equal(active, row);
  open[0]!.ask("escape");
  assert.deepEqual([log, open.length, active], [["first other", "second escape"], 0, second.opener]);
});

test("the smallest piece may come first: what it does without still works in the others", async () => {
  const again = new URL("../src/behaviours/dismiss.ts?small", import.meta.url).href;
  const small = (await import(again)) as { createLayer: typeof createLayer };
  const dialog = thing("dialog", { tag: "dialog", create: small.createLayer });
  dialog.open(); // runs the stack, and has no trap
  const panel = thing("panel", { parent: dialog.panel, trap: tabStays });
  const rows = [panel.row(), panel.row()];
  panel.open();
  rows[1]!.focus();
  assert.equal(key("Tab").defaultPrevented, true);
  assert.equal(active, rows[0]);
});
