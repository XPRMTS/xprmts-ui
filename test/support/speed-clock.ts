import { FakeElement, openPage, type FakePage } from "./page.ts";

/**
 * The few corners of a browser the speed guard asks of its window, with a clock the test turns by hand: frames that come when
 * a callback is waiting, timers, and the message a frame posts to itself, which arrives once the frame's own work is done.
 */
export interface Screen {
  /** Milliseconds from one frame to the next, if the frame's work leaves room for it. A number, or a function of the time since `play` began. */
  readonly gap?: number | ((since: number) => number);
  /** Milliseconds of work in each frame. A number, or a function of the time since `play` began. */
  readonly work?: number | ((since: number) => number);
}

type Port = { onmessage: ((event: { data: unknown }) => void) | null; close(): void };

export interface Clock {
  /** The time, in ms. */
  readonly now: () => number;
  /** What the page asked for since the start: frame callbacks and timers, and what is waiting now. */
  readonly counts: { frames: number; timers: number; messages: number };
  readonly waiting: () => { frames: number; timers: number; channels: number };
  /** Lets `ms` pass on a screen. A frame comes only when a callback is waiting for it. */
  play(ms: number, screen?: Screen): void;
}

interface Loose {
  [name: string]: unknown;
}

/** Puts the clock on a window that a test has made. */
export function installClock(win: Loose): Clock {
  let t = 1000;
  let lastFrame = -Infinity;
  let ids = 0;
  const frames = new Map<number, (now: number) => void>();
  const timers = new Map<number, { at: number; run: () => void }>();
  const counts = { frames: 0, timers: 0, messages: 0 };
  let open = 0;
  const posted: { port: Port; data: unknown }[] = [];

  /** A channel is open until both of its ports are closed, as a browser keeps it. */
  class Channel {
    readonly port1: Port = { onmessage: null, close: () => this.close(1) };
    readonly port2: Port & { postMessage(data: unknown): void };
    readonly #closed = new Set<number>();
    constructor() {
      open++;
      this.port2 = {
        onmessage: null,
        close: () => this.close(2),
        postMessage: (data: unknown) => {
          counts.messages++;
          if (!this.#closed.has(1)) posted.push({ port: this.port1, data });
        },
      };
    }
    close(port: number): void {
      if (this.#closed.has(port)) return;
      this.#closed.add(port);
      if (this.#closed.size === 2) open--;
      if (port === 1) this.port1.onmessage = null;
    }
  }

  Object.assign(win, {
    performance: { now: () => t },
    requestAnimationFrame: (callback: (now: number) => void) => (counts.frames++, frames.set(++ids, callback), ids),
    cancelAnimationFrame: (id: number) => void frames.delete(id),
    setTimeout: (run: () => void, ms: number) => (counts.timers++, timers.set(++ids, { at: t + ms, run }), ids),
    clearTimeout: (id: number) => void timers.delete(id),
    MessageChannel: Channel,
  });

  const at = (value: Screen["gap"], since: number, otherwise: number): number => (typeof value === "function" ? value(since) : (value ?? otherwise));

  return {
    now: () => t,
    counts,
    waiting: () => ({ frames: frames.size, timers: timers.size, channels: open }),
    play(ms, { gap, work } = {}) {
      const begin = t;
      const end = t + ms;
      for (;;) {
        const nextTimer = Math.min(Infinity, ...[...timers.values()].map(({ at: due }) => due));
        const nextFrame = frames.size > 0 ? Math.max(t, lastFrame + at(gap, t - begin, 1000 / 60)) : Infinity;
        const next = Math.min(nextTimer, nextFrame);
        if (next > end) break;
        t = next;
        if (nextTimer <= nextFrame) {
          for (const [id, { at: due, run }] of [...timers]) {
            if (due > t) continue;
            timers.delete(id);
            run();
          }
          continue;
        }
        const since = t - begin;
        lastFrame = t;
        const due = [...frames];
        frames.clear();
        for (const [, callback] of due) callback(t);
        // the frame's own work is done: the messages it posted arrive now
        const done = t + at(work, since, 3);
        t = done;
        for (const { port, data } of posted.splice(0)) port.onmessage?.({ data });
        // a frame that took longer than its gap makes the next one late
      }
      t = Math.max(t, end);
    },
  };
}

/** The window of a page from `openPage`, as a browser fills it in. `page.add` makes elements of its document. */
export interface Device {
  readonly coarse?: boolean;
  readonly cores?: number;
  readonly memory?: number;
  readonly saveData?: boolean;
  readonly hidden?: boolean;
}

type Query = EventTarget & { matches: boolean };

/** An element that answers `closest("[name]")`, as a browser's does: the page's fake knows only `[name="value"]`. */
export class Placed extends FakeElement {
  override closest(selector: string): FakeElement | null {
    const [, name] = selector.match(/^\[([\w-]+)\]$/) ?? [];
    if (name === undefined) return super.closest(selector);
    for (let at: FakeElement | undefined = this; at; at = at.parent) if (at.hasAttribute(name)) return at;
    return null;
  }
}

export function speedPage({ coarse = false, cores, memory, saveData = false, hidden = false }: Device = {}) {
  const page: FakePage = openPage();
  const home = page.add({}).ownerDocument as unknown as Record<string, unknown> & { defaultView: Loose; documentElement: FakeElement };
  const win = home.defaultView;
  const queries = new Map<string, Query>();
  const reads: string[] = [];
  const asked: string[] = [];
  const query = (name: string): Query => {
    asked.push(name);
    if (!queries.has(name)) queries.set(name, Object.assign(new EventTarget(), { matches: name.includes("pointer: coarse") && coarse }));
    return queries.get(name)!;
  };
  const connection = Object.assign(new EventTarget(), { saveData });
  const events = new EventTarget();
  let listeners = 0;
  const navigator = new Proxy({ hardwareConcurrency: cores, deviceMemory: memory, connection } as Record<string, unknown>, {
    get: (target, name) => (reads.push(String(name)), target[name as string]),
  });
  Object.assign(home, {
    visibilityState: hidden ? "hidden" : "visible",
    addEventListener: (type: string, listener: EventListener) => (listeners++, events.addEventListener(type, listener)),
    removeEventListener: (type: string, listener: EventListener) => (listeners--, events.removeEventListener(type, listener)),
  });
  Object.assign(win, {
    matchMedia: query,
    navigator,
  });
  const clock = installClock(win);
  const html = home.documentElement;

  return {
    page,
    clock,
    /** An element on the page, or inside `parent`. */
    add: (attributes: Record<string, string> = {}, parent: FakeElement = html): FakeElement => new Placed(home as never, attributes, parent),
    html,
    connection,
    /** Turns a media query on or off, and tells whoever listens. */
    media(name: string, on: boolean): void {
      query(name).matches = on;
      query(name).dispatchEvent(new Event("change"));
    },
    reduceMotion: (on: boolean): void => {
      query("(prefers-reduced-motion: reduce)").matches = on;
      query("(prefers-reduced-motion: reduce)").dispatchEvent(new Event("change"));
    },
    hide(on: boolean): void {
      home.visibilityState = on ? "hidden" : "visible";
      events.dispatchEvent(new Event("visibilitychange"));
    },
    /** How many times the page was asked a media query. */
    questions: (): number => asked.length,
    /** What the page was asked: media queries and the properties of the navigator. */
    asked: (): readonly string[] => [...new Set(asked)],
    reads: (): readonly string[] => [...new Set(reads)],
    /** How many listeners the guard has on the document now. */
    listening: (): number => listeners,
  };
}
