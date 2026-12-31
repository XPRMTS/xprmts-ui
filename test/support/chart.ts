import type { ChartData } from "../../src/behaviours/chart-base/data.ts";
import { asRoot, FakeElement, type FakeDocument, type FakePage } from "./page.ts";

// The chart reserves 52px for labels, leaving a 200px plot.
export const WIDE = 320;
export const TALL = 252;

export class Part extends FakeElement {
  readonly tag: string;
  readonly inside: Part[] = [];
  textContent = "";
  className = "";
  value = "";
  max = "";
  disabled = false;
  clientWidth = WIDE;
  clientHeight = TALL;

  constructor(own: FakeDocument, tag: string) {
    super(own);
    this.tag = tag;
    Object.defineProperty(this, "children", { value: this.inside });
  }
  offsetHeight = TALL;
  getBoundingClientRect(): object {
    return { left: 0, top: 0, width: WIDE, height: TALL };
  }
  get offsetWidth(): number {
    return this.className.endsWith("__drawing") ? WIDE : this.textContent.length * 8;
  }
  parentNode: Part | null = null;
  nextSibling: Part | null = null;
  get rows(): Part[] { return this.inside; }
  get cells(): Part[] { return this.inside; }
  insertBefore(part: Part): void {
    this.append(part);
  }
  override setAttribute(name: string, value: string): void {
    if (name === "class") this.className = value;
    super.setAttribute(name, value);
  }
  append(...parts: Part[]): void {
    for (const part of parts) {
      const was = (part.parent as Part | undefined)?.inside;
      if (was && was !== this.inside && was.includes(part)) was.splice(was.indexOf(part), 1); // a move, as in a page
      this.inside.push(part);
      part.parent = this;
      part.parentNode = this;
    }
  }
  replaceChildren(...parts: Part[]): void {
    this.inside.length = 0;
    this.append(...parts);
  }
  remove(): void {
    const among = (this.parent as Part).inside;
    among.splice(among.indexOf(this), 1);
  }
  contains(): boolean {
    return true;
  }
  matches(): boolean {
    return false;
  }
  override closest(): null {
    return null;
  }
  override querySelector(tag: string): FakeElement | null {
    return this.inside.find((part) => part.tag === tag) ?? this.inside.map((part) => part.querySelector(tag)).find(Boolean) ?? null;
  }
  all(name: string): Part[] {
    return [...(this.className.endsWith(`__${name}`) ? [this] : []), ...this.inside.flatMap((part) => part.all(name))];
  }
  one(name: string): Part {
    return this.all(name)[0]!;
  }
}

class Table extends Part {
  readonly caption: { textContent: string };
  readonly tHead: Part;
  readonly tBodies: readonly Part[];

  constructor(own: FakeDocument, { names, series }: ChartData, caption: string) {
    super(own, "table");
    this.caption = { textContent: caption };
    const cell = (tag: string, text: string): Part => Object.assign(new Part(own, tag), { textContent: text });
    const row = (...cells: Part[]): Part => {
      const made = new Part(own, "tr");
      made.append(...cells);
      return made;
    };
    this.tHead = new Part(own, "thead");
    this.tHead.append(row(cell("th", "Day"), ...series.map(({ name }) => cell("th", name))));
    const body = new Part(own, "tbody");
    body.append(...names.map((name, i) => row(cell("th", name), ...series.map(({ values }) => cell("td", values[i] == null ? "" : String(values[i]))))));
    this.tBodies = [body];
  }
}

export function mountChart<T>(page: FakePage, data: ChartData, caption: string, mount: (root: HTMLElement) => T) {
  const base = page.html.ownerDocument;
  const view = Object.assign(new EventTarget(), base.defaultView, {
    devicePixelRatio: 1,
    ResizeObserver: class { observe(): void {} disconnect(): void {} },
    getComputedStyle: () => ({ direction: "ltr", width: "34px", getPropertyValue: () => "200ms" }),
  });
  const own: FakeDocument = Object.assign(new EventTarget(), base, {
    defaultView: view,
    createElement: (tag: string) => new Part(own, tag),
    createElementNS: (_: string, tag: string) => new Part(own, tag),
  });
  const root = new Part(own, "figure");
  root.parent = page.html;
  const table = new Table(own, data, caption);
  root.append(table);
  const copy = mount(asRoot(root));
  const range = root.one("range");
  return {
    root,
    table,
    range,
    copy,
    isReading: () => root.one("drawing").classList.contains("xpui-is-reading"),
    key: (key: string, shift = false): void => void range.dispatchEvent(Object.assign(new Event("keydown", { cancelable: true }), { key, shiftKey: shift })),
  };
}
