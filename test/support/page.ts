/**
 * The few corners of a browser the runtime touches, with a clock the test turns by hand. It is not a DOM: what a real
 * browser does with a piece is checked in a real browser.
 */

class FakeClassList {
  readonly #names = new Set<string>();
  readonly #changed: () => void;

  constructor(changed: () => void) {
    this.#changed = changed;
  }

  contains(name: string): boolean {
    return this.#names.has(name);
  }

  toggle(name: string, on: boolean): void {
    if (on) this.#names.add(name);
    else this.#names.delete(name);
    this.#changed();
  }
}

/** As much of a document as a piece asks of its own. */
export interface FakeDocument {
  readonly documentElement: FakeElement | null;
  readonly defaultView: { matchMedia(): EventTarget & { matches: boolean } } | null;
}

/** Where a browser keeps what is inside a <template>: a document with no window and nothing in it. */
export const templateDocument: FakeDocument = { documentElement: null, defaultView: null };

let made = 0;

/**
 * Shows node its name and nothing else. When an assert fails, node writes out both sides with everything they lead to, and
 * an element leads to the whole page: that once took all the memory of the machine. An assert does not ask
 * `util.inspect.custom`, so whatever an element is given, now or later, is kept out of the list of its properties. The
 * name has a number, or two elements would count as equal in `deepEqual`, which compares that same list.
 */
export class Named extends EventTarget {
  readonly is: string;

  constructor() {
    super();
    this.is = `${new.target.name} no. ${++made}`;
    for (const key of Reflect.ownKeys(this)) Object.defineProperty(this, key, { enumerable: key === "is" });
    return new Proxy(this, { defineProperty: (on, key, its) => Reflect.defineProperty(on, key, { ...its, enumerable: key === "is" }) });
  }
}

export class FakeElement extends Named {
  readonly nodeType: number = 1;
  readonly classList = new FakeClassList(() => this.changed("class"));
  readonly style = {
    properties: new Map<string, string>(),
    setProperty: (name: string, value: string): void => void this.style.properties.set(name, value),
    removeProperty: (name: string): void => void this.style.properties.delete(name),
  };
  readonly observers = new Set<(attribute: string, on: FakeElement) => void>();
  readonly children: Record<string, FakeElement> = {};
  /** Not private: node asks an element it writes out for its `href`, past the proxy, and a private field is not there. */
  readonly given: Map<string, string>;

  ownerDocument: FakeDocument;
  parent: FakeElement | undefined;

  constructor(ownerDocument: FakeDocument, attributes: Readonly<Record<string, string>> = {}, parent?: FakeElement) {
    super();
    this.given = new Map(Object.entries(attributes));
    this.ownerDocument = ownerDocument;
    this.parent = parent;
  }

  /** The top of the tree the element is in. On a page this is the html element, where a browser answers the document. */
  getRootNode(): FakeElement {
    return this.parent?.getRootNode() ?? this;
  }

  /** Reads one kind of selector: `[name="value"]`. It is nothing that any other one means. */
  closest(selector: string): FakeElement | null {
    const [, name, value] = selector.match(/^\[([\w-]+)="([^"]*)"\]$/) ?? [];
    if (name === undefined) return null;
    return this.getAttribute(name!) === value ? this : (this.parent?.closest(selector) ?? null);
  }

  getAttribute(name: string): string | null {
    return this.given.get(name) ?? null;
  }

  hasAttribute(name: string): boolean {
    return this.given.has(name);
  }

  setAttribute(name: string, value: string): void {
    this.given.set(name, value);
    this.changed(name);
  }

  removeAttribute(name: string): void {
    this.given.delete(name);
    this.changed(name);
  }

  querySelector(selector: string): FakeElement | null {
    return this.children[selector] ?? null;
  }

  /** Tells whoever watches this element, and whoever watches from above. */
  changed(attribute: string, on: FakeElement = this): void {
    for (const tell of [...this.observers]) tell(attribute, on);
    this.parent?.changed(attribute, on);
  }
}

/** Nothing crosses it by itself: what is inside has no parent above it, only this host. */
class FakeShadowRoot extends FakeElement {
  override readonly nodeType = 11;
  readonly host: FakeElement;

  constructor(host: FakeElement) {
    super(host.ownerDocument);
    this.host = host;
  }
}

class FakeObserver {
  readonly #callback: () => void;
  readonly #stops: (() => void)[] = [];

  constructor(callback: () => void) {
    this.#callback = callback;
  }

  observe(element: FakeElement, { attributeFilter, subtree = false }: { attributeFilter: string[]; subtree?: boolean }): void {
    const tell = (attribute: string, on: FakeElement): void => {
      if (attributeFilter.includes(attribute) && (subtree || on === element)) page.report(this.#callback);
    };
    element.observers.add(tell);
    this.#stops.push(() => element.observers.delete(tell));
  }

  disconnect(): void {
    for (const stop of this.#stops) stop();
  }
}

/** Where an observer's callback goes. A test can hold them back, as a browser does until the current code is done. */
const page = { report: (callback: () => void): void => callback() };

/** A document with a visitor in front of it. */
interface FakeView {
  readonly html: FakeElement;
  /** A new element, inside the page unless `parent` says where. "nowhere" is off the page. */
  add(attributes?: Readonly<Record<string, string>>, parent?: FakeElement | "nowhere"): FakeElement;
  /** Turns the visitor's reduced-motion setting on or off. */
  prefersReduced(on: boolean): void;
}

export interface FakePage extends FakeView {
  /** A page inside this one. The globals stay this page's, as they do for a script that reaches into an iframe. */
  frame(): FakeView;
  /** A new shadow tree on an element, to add elements to. */
  shadow(host: FakeElement): FakeElement;
  /** Keeps observers from hearing anything until the next page. */
  holdObservers(): void;
  /** What `document.querySelectorAll` finds. */
  readonly found: FakeElement[];
  /** Runs `count` frames, `ms` apart. */
  frames(count: number, ms?: number): void;
  /** Frames asked for and not yet run. Zero means the page is at rest. */
  waiting(): number;
}

function openView(): FakeView & { readonly document: FakeDocument } {
  const query = Object.assign(new EventTarget(), { matches: false });
  const document: { -readonly [Key in keyof FakeDocument]: FakeDocument[Key] } = { documentElement: null, defaultView: Object.assign(new EventTarget(), { matchMedia: () => query }) };
  const html = (document.documentElement = new FakeElement(document));
  // keys and the focus are for the whole page. Not among its properties, so a test that makes a page of its own from this one keeps its own
  Object.defineProperty(document, "addEventListener", { value() {}, writable: true });
  return {
    document,
    html,
    add: (attributes, parent = html) =>
      // not switched off, and without the keyboard's focus ring. A test that needs either says so
      Object.assign(new FakeElement(document, attributes, parent === "nowhere" ? undefined : parent), { matches: () => false }),
    prefersReduced(on) {
      query.matches = on;
      query.dispatchEvent(new Event("change"));
    },
  };
}

/** Puts a fresh page on the globals the runtime reads. */
export function openPage(): FakePage {
  page.report = (callback) => callback();
  const { document, ...view } = openView();
  const found: FakeElement[] = [];
  let queue: ((now: number) => void)[] = [];
  let now = 1000;

  Object.assign(globalThis, {
    document: Object.assign(new EventTarget(), document, { readyState: "complete", querySelectorAll: () => found }),
    matchMedia: document.defaultView!.matchMedia,
    MutationObserver: FakeObserver,
    requestAnimationFrame: (callback: (now: number) => void) => queue.push(callback),
  });

  return {
    ...view,
    found,
    frame: openView,
    shadow: (host) => new FakeShadowRoot(host),
    holdObservers: () => void (page.report = () => {}),
    frames(count, ms = 16) {
      for (let i = 0; i < count; i++) {
        now += ms;
        const due = queue;
        queue = [];
        for (const callback of due) callback(now);
      }
    },
    waiting: () => queue.length,
  };
}

export const asRoot = (element: FakeElement): HTMLElement => element as unknown as HTMLElement;
