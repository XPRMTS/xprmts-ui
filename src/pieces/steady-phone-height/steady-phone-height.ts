import { createMount } from "../../core/runtime/index.ts";

export const defaults = {};

/** What the window hears when a turned phone has given the lock a new height. `detail` is a `SteadyHeight`. */
export const HEIGHT_EVENT = "xpui-steady-height";

export interface SteadyHeight {
  /** The new height of one screen, in px. */
  readonly height: number;
  /** What asked for the read: `width`, `orientation`, `settle` (the bar settling after a turn) or `focusout`. */
  readonly why: string;
}

/**
 * `locked`: a phone, its height written. `css`: a phone where nothing is written (no height read yet, or the page refuses the
 * write), so CSS's own `100svh` stands. `desktop`: nothing is done, CSS follows the window. `card`: the start page's picture.
 */
export type SteadyState = "locked" | "css" | "desktop" | "card";

/** Where the lock writes when a browser has no constructable stylesheets: one `<style>` element for the document. */
export const STYLE_ID = "xpui-steady-height";

/** After a turn the bar settles: any resize in this time reads again. */
const SETTLE_MS = 1000;
/** The reads after a turn. The first is the page already redrawing for its new shape; the second catches a bar that settled late. */
const READS_AFTER_A_TURN = [60, 500] as const;
/** A turn arrives up to three times (the width, orientationchange, the screen's own change). The first one counts. */
const ONE_TURN_MS = 150;
/** A field lets go of a keyboard: the page has its whole height back a moment later. */
const FIELD_LETS_GO_MS = 400;
/**
 * The most the browser's bar can change the window's height. Measured: 89 px (iPhone 15 Pro Max model, 739 to 828) and 56 px (Pixel
 * 7 model, 839 to 895). 120 leaves a third over the larger. A coarse-pointer window that changes height by more, with its width
 * the same (split screen, the divider dragged, Stage Manager, a Chromebook in tablet mode), is a real resize.
 */
const BAR_MAX = 120;
/** A phone is never under 320 px tall at its smallest; a phone on its side (568 wide or more) goes down to 200. */
const FLOOR = 320;
const FLOOR_SIDEWAYS = 200;
const SIDEWAYS_FROM = 480;

const EDITABLE =
  "input:not([type=checkbox],[type=radio],[type=button],[type=submit],[type=range],[type=color],[type=file]),textarea,select,[contenteditable]:not([contenteditable=false])";

interface Lock {
  users: number;
  readonly phone: boolean;
  height(): number | null;
  end(): void;
}

/** One lock for each document, shared by every section that mounts it. */
const locks = new WeakMap<Document, Lock>();

/**
 * On a phone it reads the small viewport once, in pixels, exactly as `100svh` lays it out, and writes it where the stylesheet
 * reads it. That is the number CSS already had, so its arrival moves nothing. After that a change of height alone (the browser's
 * bar, a keyboard) is never read: only a turn of the phone reads again. On a desktop it does nothing at all.
 */
function createLock(doc: Document): Lock {
  const win = doc.defaultView!;
  const matches = (query: string): boolean => win.matchMedia(query).matches;
  const phone = matches("(pointer: coarse)") || !matches("(pointer: fine) and (hover: hover)");
  let height: number | null = null;
  const lock: Lock = { users: 0, phone, height: () => height, end() {} };
  if (!phone) return lock;

  const life = new AbortController();
  const on = { signal: life.signal, passive: true };
  const timers = new Set<number>();
  const later = (run: () => void, ms: number): number => {
    const id = win.setTimeout(() => {
      timers.delete(id);
      run();
    }, ms);
    timers.add(id);
    return id;
  };

  // The height is written through a constructable stylesheet, which a strict Content Security Policy does not block. A browser
  // without them gets one <style> element, and that is checked: a page that refuses it has not been given the number.
  const canAdopt = typeof win.CSSStyleSheet === "function" && "adoptedStyleSheets" in doc && typeof win.CSSStyleSheet.prototype.replaceSync === "function";
  let sheet: CSSStyleSheet | undefined;
  let style: HTMLStyleElement | undefined;
  /** A page that refuses the <style> element is not asked again: every try would be one more violation in its console. */
  let refused = false;
  /** Whether the text is now in force. */
  const write = (text: string): boolean => {
    if (canAdopt) {
      if (!sheet) {
        sheet = new win.CSSStyleSheet();
        doc.adoptedStyleSheets = [...doc.adoptedStyleSheets, sheet];
      }
      sheet.replaceSync(text);
      return true;
    }
    if (!style) {
      style = doc.createElement("style");
      style.id = STYLE_ID;
      doc.head.append(style);
    }
    style.textContent = text;
    if ((style.sheet?.cssRules.length ?? 0) > 0) return true;
    refused = true;
    style.remove();
    return false;
  };
  let written = "";
  const hasSvh = win.CSS?.supports("height", "100svh") === true;
  let width = win.innerWidth;
  /** The window's height when it was last read: what a height change is measured from. */
  let settled = win.innerHeight;
  let open = false;
  let closing: number | undefined;
  let settling: number | undefined;
  let waitingForField = false;
  let lastTurn = -Infinity;

  /** The small viewport in px, exactly as `100svh` lays out (not rounded, so writing it moves nothing). */
  const small = (): number => {
    if (!hasSvh) return win.innerHeight;
    const probe = doc.createElement("div");
    probe.style.cssText = "position:fixed;top:0;left:0;width:0;height:100svh;visibility:hidden;pointer-events:none";
    doc.documentElement.append(probe);
    const tall = probe.getBoundingClientRect().height;
    probe.remove();
    return tall;
  };
  const floor = (): number => (win.innerWidth > win.innerHeight && win.innerWidth >= SIDEWAYS_FROM ? FLOOR_SIDEWAYS : FLOOR);
  /** The screen's own height for the way the phone is held, for a backdrop that must reach the bottom. */
  const screenTall = (): number => {
    const { width: across, height: down } = win.screen;
    return win.innerWidth > win.innerHeight ? Math.min(across, down) : Math.max(across, down);
  };

  /** What has the focus, followed down through shadow roots: from outside, a field in one is only its host. */
  const focused = (): Element | null => {
    let at = doc.activeElement;
    for (let inner = at?.shadowRoot?.activeElement; inner; inner = at.shadowRoot?.activeElement) at = inner;
    return at;
  };
  /** A field that is typed into, or a frame (what is typed into inside it is out of sight, so the keyboard is taken as up). */
  const typing = (): boolean => {
    const at = focused();
    return at !== null && (at.localName === "iframe" || at.matches(EDITABLE));
  };

  /**
   * A keyboard can be up while the window changes. Where it shrinks the whole page, a read made under it is too short, or was
   * refused under the floor. When the field lets go the page has its height back: read once more, if the keyboard is not simply on
   * its way to another field.
   */
  function waitForField(): void {
    if (waitingForField) return;
    waitingForField = true;
    doc.addEventListener(
      "focusout",
      () => {
        waitingForField = false;
        later(() => read("focusout"), FIELD_LETS_GO_MS);
      },
      { once: true, signal: life.signal },
    );
  }

  function read(why: string): void {
    if (life.signal.aborted || refused) return;
    // the keyboard is on its way to another field and still shrinks the page: a read now would write the short height
    if (why === "focusout" && typing()) return waitForField();
    settled = win.innerHeight;
    const tall = small();
    if (tall >= floor()) {
      const text = `:root:root{--xpui-steady-h:${tall}px;--xpui-steady-cover:${Math.max(screenTall(), tall)}px}`;
      if (text !== written && write(text)) {
        const first = height === null;
        written = text;
        height = tall;
        if (!first) win.dispatchEvent(new CustomEvent<SteadyHeight>(HEIGHT_EVENT, { detail: { height: tall, why } }));
      }
    }
    if (why !== "load" && typing()) waitForField();
  }

  /** Reads again for as long as resizes keep coming, and for a second after the last: the bar settles after a turn. */
  function openWindow(): void {
    open = true;
    if (closing !== undefined) {
      win.clearTimeout(closing);
      timers.delete(closing);
    }
    closing = later(() => void ((open = false), (closing = undefined)), SETTLE_MS);
  }

  function turned(why: string): void {
    width = win.innerWidth;
    const now = win.performance.now();
    if (now - lastTurn < ONE_TURN_MS) return;
    lastTurn = now;
    for (const ms of READS_AFTER_A_TURN) later(() => read(why), ms);
    openWindow();
  }

  win.addEventListener(
    "resize",
    () => {
      if (win.innerWidth !== width) return turned("width");
      // A height alone is usually the browser's bar or a keyboard, and is not read. Three things are different: a window that has
      // had no height yet (a page opened while hidden), the settling after a turn, and a change too big for any bar (split screen,
      // a dragged divider). That last one is a keyboard instead while a field has the focus, and is read when the field lets go.
      if (Math.abs(win.innerHeight - settled) > BAR_MAX) {
        if (typing()) waitForField();
        else openWindow();
      }
      if (open) openWindow(); // every resize in it keeps it open: a divider dragged slowly is read to its end
      if ((open || (height === null && !refused)) && settling === undefined) {
        settling = later(() => {
          settling = undefined;
          read("settle");
        }, READS_AFTER_A_TURN[0]);
      }
    },
    on,
  );
  win.addEventListener("orientationchange", () => turned("orientation"), on);
  win.screen.orientation?.addEventListener("change", () => turned("orientation"), on);

  read("load");
  lock.end = () => {
    life.abort();
    for (const id of timers) win.clearTimeout(id);
    timers.clear();
    if (sheet) doc.adoptedStyleSheets = doc.adoptedStyleSheets.filter((one) => one !== sheet);
    style?.remove();
    height = null;
  };
  return lock;
}

export const mount = createMount(defaults, ({ root, signal }) => {
  // the start page's picture is only a picture: it measures nothing
  if (root.getAttribute("data-xpui-view") === "card") return { state: (): SteadyState => "card", height: (): number | null => null };

  // a piece cloned from a template has no window until it is on a page: the script's page stands in
  const doc = root.ownerDocument.defaultView ? root.ownerDocument : document;
  let lock = locks.get(doc);
  if (!lock) locks.set(doc, (lock = createLock(doc)));
  const mine = lock;
  mine.users++;
  signal.addEventListener("abort", () => {
    if (--mine.users > 0) return;
    mine.end();
    if (locks.get(doc) === mine) locks.delete(doc);
  });

  return {
    /** `locked` on a phone, `desktop` on anything with a mouse. */
    state: (): SteadyState => (!mine.phone ? "desktop" : mine.height() === null ? "css" : "locked"),
    /** The height written, in px, or nothing on a desktop, or where it has not been read or the page refuses it. */
    height: (): number | null => mine.height(),
  };
});
