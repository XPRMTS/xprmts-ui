import { onReset, onReturn } from "../../behaviours/form-reset.ts";
import { createSprings } from "../../behaviours/springs.ts";
import { createMount } from "../../core/runtime/index.ts";
import { springs } from "../../tokens/motion.ts";
import { cutFor, developed } from "./develop.ts";
import { extensionOf, isPicture, nameParts, said, sameFile, shortName, sizeWords, takes } from "./files.ts";
import { fitNames } from "./names.ts";
import { createThumbs } from "./thumbs.ts";

export const defaults = {
  maxMb: 5,
  maxFiles: 8,
  multiple: true,
  tooBig: "Over {max}, not added",
  wrongType: "Not a kind this takes",
  tooMany: "{n} files at most, {left} left out",
  more: "{left} more can't be added",
  sending: "Sending",
  sent: "Sent",
  failed: "Not sent",
  removed: "Removed",
  stopped: "Stopped at {percent}",
  /** Added to the label of a button when two lines have the same name: "Remove: image.png (2 of 3)". */
  nth: "{n} of {total}",
};

/** What it tells the page, on its root: the list as it stands. */
export const events = { change: "xpui-file-upload-change" } as const;

/** What the page's function is given for one file. */
export interface Delivery {
  /** How much of the file is gone, from 0 to 1, as the page knows it. Never call it with a guess. */
  readonly progress: (share: number) => void;
  /** Stopped by the person: end the work. */
  readonly signal: AbortSignal;
}
export type Sender = (file: File, delivery: Delivery) => Promise<void>;

export type State = "ready" | "sending" | "done" | "failed" | "stopped";
/** What was never taken stands in the list until it is put away, and is none of the page's files. */
type Shown = State | "refused";

/** How many refused files of one go get a line of their own. The rest are counted in one sentence. */
const REFUSED = 3;
/** The room of one file, in px, as a spring counts it: it lands when less than half of one is left. */
const ROOM_PX = 64;
/** A refused file is shown too, up to this size. Past it, its picture is not worth the memory. */
const READ_MAX = 100_000_000;

interface Row {
  /** Its own, for as long as this copy lives: names repeat, this does not. */
  readonly id: string;
  readonly file: File;
  readonly item: HTMLElement;
  readonly element: HTMLElement;
  /** `room`: how far its line has opened. `share`: how much of the picture stands. `closed`: how far its cuts have closed. All 0 to 1. */
  readonly look: ReturnType<typeof createSprings<"room" | "share" | "closed">>;
  readonly life: AbortController;
  /** What each of its buttons says before the file's name is added. */
  readonly labels: ReadonlyMap<HTMLElement, string>;
  state: Shown;
  /** The share that has really gone. */
  sent: number;
  controller: AbortController | undefined;
  reason: string;
}

/** The share of a picture that counts as nothing left to come, as px for its spring: a quarter of a percent. */
const STRIPS_PX = 200;
const ROOM = "--xpui-file-upload-room";
const FULL = "--xpui-file-upload-full";
let uploads = 0;
/** What the person can see in a list: the page's files, each with its id. */
export interface Listed {
  readonly id: string;
  readonly name: string;
  readonly size: number;
  readonly state: State;
}

export const mount = createMount(defaults, ({ root, options, motion, signal }) => {
  const view = root.ownerDocument.defaultView!;
  const locale = root.closest("[lang]")?.getAttribute("lang") || view.navigator.language || "en";
  const input = root.querySelector<HTMLInputElement>(".xpui-file-upload__input")!;
  const list = root.querySelector<HTMLElement>(".xpui-file-upload__files")!;
  const prototype = list.querySelector<HTMLElement>(".xpui-file-upload__item")!;
  const wrong = root.querySelector<HTMLElement>(".xpui-file-upload__wrong")!;
  const status = root.querySelector<HTMLElement>(".xpui-file-upload__said")!;
  const accept = input.getAttribute("accept") ?? "";
  const max = options.maxMb * 1_000_000;
  /** Every line there is, from the top. One that leaves is out of `rows` at once, and here until its room has closed. */
  const lines: Row[] = [];
  const rows: Row[] = [];
  let sender: Sender | undefined;
  const small = createThumbs(view, signal);
  prototype.remove(); // it stays here, whole, and goes back into the list when this copy ends
  let counted = 0;

  // two of them on one page: what belongs together is found by its id
  if (root.ownerDocument.getElementById?.(input.id) !== input) {
    const [was, is] = [input.id, `${input.id}-${++uploads}`];
    for (const one of root.querySelectorAll<HTMLElement>("[id], [for], [aria-describedby]"))
      for (const name of ["id", "for", "aria-describedby"]) if (one.hasAttribute(name)) one.setAttribute(name, one.getAttribute(name)!.replaceAll(was, is));
  }

  /** What the field's description was before this copy changed it, for when it ends. */
  const described = input.getAttribute("aria-describedby");

  // the cuts are whole pixels of the screen, also after the page is zoomed
  const cut = (): void => {
    const { dot, seam } = cutFor(view.devicePixelRatio);
    root.style.setProperty("--xpui-file-upload-dot", `${dot}px`);
    root.style.setProperty("--xpui-file-upload-seam", `${seam}px`);
  };
  /** The surface begins on a whole pixel of the screen. Looked at as a movement begins, so that nothing moves after one has ended. */
  const surface = root.querySelector<HTMLElement>(".xpui-file-upload__surface")!;
  const off = { left: 0, top: 0 };
  function align(): void {
    const { dot } = cutFor(view.devicePixelRatio);
    const box = surface.getBoundingClientRect();
    for (const side of ["left", "top"] as const) {
      const at = box[side] - off[side];
      off[side] = Math.round(at / dot) * dot - at || 0;
      surface.style.setProperty(`--xpui-file-upload-${side}`, `${off[side].toFixed(4)}px`);
    }
  }
  cut();
  view.addEventListener("resize", () => {
    cut();
    align();
  }, { signal });
  // and as it comes into view, or the page has stopped with it in view: so the first file finds it at its place
  if (view.IntersectionObserver) {
    let inView = false;
    const seen = new view.IntersectionObserver((entries) => {
      inView = entries.at(-1)!.isIntersecting;
      if (inView) align();
    });
    view.document.addEventListener("scrollend", () => {
      if (inView) align();
    }, { signal });
    seen.observe(surface);
    signal.addEventListener("abort", () => seen.disconnect());
  }
  const names = fitNames(root, list, signal, align);
  list.setAttribute("role", "list");

  // ---- what the person is told
  /** In the place of the words of the drop area: what could not even get a line of its own. */
  const sentenceOf = wrong.querySelector<HTMLElement>(".xpui-file-upload__turn")!;
  /** The field is described by the sentence only while there is one. */
  function describe(on: boolean): void {
    const rest = (input.getAttribute("aria-describedby") ?? "").split(" ").filter((one) => one !== "" && one !== wrong.id);
    input.setAttribute("aria-describedby", (on ? [...rest, wrong.id] : rest).join(" "));
  }
  function refuse(sentence = ""): void {
    const was = root.hasAttribute("data-xpui-wrong");
    if (sentence) sentenceOf.textContent = sentence;
    root.toggleAttribute("data-xpui-wrong", sentence !== "");
    input.toggleAttribute("aria-invalid", sentence !== "");
    if (sentence) input.setAttribute("aria-invalid", "true");
    describe(sentence !== "");
    if (sentence || !was) return;
    // the words are drawn going out, and stay until they have: then nobody comes across an old sentence
    const timed = view.getComputedStyle(sentenceOf).getPropertyValue("transition-duration").split(",").some((time) => parseFloat(time) > 0);
    // a piece that is hidden draws nothing and no event ever comes; a move that never began has nothing to end
    const drawn = sentenceOf.getClientRects?.().length !== 0;
    const moving = drawn && timed && (sentenceOf.getAnimations ? sentenceOf.getAnimations().length > 0 : true);
    if (!moving) sentenceOf.textContent = "";
    else {
      // it has gone out of sight, or the move was cut short (hidden in the middle of it): either way nobody comes across the old words
      const names = ["transitionend", "transitioncancel"] as const;
      const end = (): void => {
        for (const name of names) sentenceOf.removeEventListener(name, end);
        if (!root.hasAttribute("data-xpui-wrong")) sentenceOf.textContent = "";
      };
      for (const name of names) sentenceOf.addEventListener(name, end, { signal });
    }
  }
  describe(false);
  /** What one `add` has to say is said in one sentence: each word set over the one before it is never heard. */
  let batch: string[] | undefined;
  /** How many files one `add` left out, with the ones of an `add` that the page's listener made inside it. */
  let leftOut = 0;
  const tell = (text: string): void => {
    if (batch) batch.push(text);
    else status.textContent = text;
  };
  /** The page's files: what was refused is not one of them. */
  const kept = (): Row[] => rows.filter(({ state }) => state !== "refused");
  const listed = (): Listed[] => kept().map(({ id, file, state }) => ({ id, name: file.name, size: file.size, state: state as State }));
  const emit = (): void => {
    root.dispatchEvent(new CustomEvent(events.change, { bubbles: true, detail: { files: listed() } }));
  };

  /** The form sends what is in the list: the field itself holds those files, and nothing it refused. */
  const transfer = (): (new () => DataTransfer) | undefined => (view as unknown as { DataTransfer?: new () => DataTransfer }).DataTransfer;
  function sync(): void {
    const Transfer = transfer();
    if (!Transfer) return;
    try {
      const all = new Transfer();
      for (const { file } of kept()) all.items.add(file);
      input.files = all.files;
    } catch {
      // a browser that does not let a script fill the field: the list is still right, the field is the person's own
    }
  }

  // ---- one line
  const percent = (share: number): string => `${Math.round(share * 100)}%`;
  /** One place for everything that can be said of a file, and one thing at a time in it. */
  function words({ file, look, sent, reason }: Row, state: Shown): string {
    const size = sizeWords(file.size, locale);
    switch (state) {
      case "sending": return percent(look.now.share);
      case "done": return size;
      case "stopped": return said(options.stopped, { percent: percent(sent) });
      case "failed": case "refused": return reason || options.failed;
      default: return size;
    }
  }
  const write = (element: HTMLElement, text: string): void => {
    if (element.textContent !== text) element.textContent = text;
  };

  function draw(row: Row): void {
    const { element, item, look } = row;
    const { room, share, closed } = look.now;
    if (item.style.getPropertyValue(ROOM) !== String(room)) {
      item.style.setProperty(ROOM, String(room));
      // the drop area gives exactly the room that the first file takes, by the same number: the surface stands still
      root.style.setProperty(FULL, String(Math.min(1, lines.reduce((sum, line) => sum + line.look.now.room, 0))));
    }
    const { strips, reach } = developed(share);
    element.style.setProperty("--xpui-file-upload-strips", String(strips));
    element.style.setProperty("--xpui-file-upload-reach", String(reach));
    element.style.setProperty("--xpui-file-upload-open", String(1 - Math.min(1, closed)));
    // one value drives the picture and the words: how it ended is said when the picture has got there, and never ahead of it
    const shown: Shown = row.state !== "ready" && row.state !== "refused" && share < row.sent ? "sending" : row.state;
    write(element.querySelector<HTMLElement>(".xpui-file-upload__is")!, words(row, shown));
    if (element.getAttribute("data-xpui-state") !== shown) turn(element, shown);
    // the last strip stands: now the cuts close
    if (row.state === "done" && share >= 1 && closed === 0) look.to({ closed: 1 }, springs.glide, { closed: 12 });
    if (room <= 0 && !rows.includes(row)) gone(row);
  }

  function turn(element: HTMLElement, shown: Shown): void {
    element.setAttribute("data-xpui-state", shown);
    const again = element.querySelector<HTMLElement>(".xpui-file-upload__again")!;
    const held = element.ownerDocument.activeElement === again;
    again.toggleAttribute("hidden", shown !== "failed" && shown !== "stopped");
    // "Try again" had the focus and is gone: the focus stays in the line, so a keyboard user keeps their place
    if (held && again.hasAttribute("hidden")) element.querySelector<HTMLElement>(".xpui-file-upload__remove")!.focus({ preventScroll: true });
  }

  /** A name that stands on two lines says which of them a button belongs to. */
  function relabel(): void {
    for (const row of rows) {
      const same = rows.filter(({ file }) => file.name === row.file.name);
      const place = same.length > 1 ? ` (${said(options.nth, { n: String(same.indexOf(row) + 1), total: String(same.length) })})` : "";
      for (const [button, label] of row.labels) button.setAttribute("aria-label", `${label}: ${row.file.name}${place}`);
    }
  }

  function build(file: File, state: Shown, reason = ""): Row {
    const item = prototype.cloneNode(true) as HTMLElement;
    item.removeAttribute("hidden");
    const element = item.querySelector<HTMLElement>(".xpui-file-upload__row")!;
    const life = new AbortController();
    signal.addEventListener("abort", () => life.abort(), { once: true });
    const [head, tail] = nameParts(file.name);
    element.querySelector<HTMLElement>(".xpui-file-upload__head")!.textContent = head;
    element.querySelector<HTMLElement>(".xpui-file-upload__tail")!.textContent = tail;
    element.querySelector<HTMLElement>(".xpui-file-upload__name")!.setAttribute("title", file.name);
    for (const kind of element.querySelectorAll<HTMLElement>(".xpui-file-upload__kind")) kind.textContent = extensionOf(file.name);
    const labels = new Map(Array.from(element.querySelectorAll<HTMLElement>("button"), (button) => [button, button.getAttribute("aria-label") ?? button.textContent ?? ""] as const));
    // a file that is only chosen, and waits for the form, is whole: nothing of it is under way
    const still = state === "ready" ? 1 : 0;
    const look = createSprings({ root, motion, signal: life.signal }, { room: 0, share: still, closed: still }, () => draw(row));
    const row: Row = { id: `xpui-f${++counted}`, file, item, element, look, life, labels, state, sent: 0, controller: undefined, reason };
    lines.push(row);
    rows.push(row);
    relabel();
    if (isPicture(file)) element.setAttribute("data-xpui-kind", "reading"); // no letters that turn into a picture a moment later
    list.append(item);
    names.fit([element]);
    draw(row);
    void read(row);
    look.to({ room: 1 }, springs.sheet, { room: ROOM_PX });
    return row;
  }

  /** A picture that the browser can read is shown; anything else is its name and its ending. */
  async function read({ file, element, life }: Row): Promise<void> {
    if (!isPicture(file)) return;
    const image = file.size > READ_MAX ? undefined : await small(file);
    if (!image) return element.removeAttribute("data-xpui-kind"); // a file called .png that is not one: its name and its ending
    if (!life.signal.aborted) {
      for (const canvas of element.querySelectorAll<HTMLCanvasElement>(".xpui-file-upload__canvas")) {
        Object.assign(canvas, { width: image.width, height: image.height });
        canvas.getContext("2d")?.drawImage(image, 0, 0);
      }
      element.setAttribute("data-xpui-kind", "picture");
    }
    image.close();
  }

  // ---- sending, as the page's function does it
  async function send(row: Row): Promise<void> {
    if (!sender || row.state === "sending" || row.state === "refused") return;
    const controller = new AbortController();
    Object.assign(row, { controller, state: "sending" as State, sent: 0, reason: "" });
    row.look.set({ share: 0, closed: 0 });
    draw(row);
    tell(`${options.sending}: ${row.file.name}`);
    try {
      await sender(row.file, {
        signal: controller.signal,
        progress: (share) => {
          if (row.controller !== controller || controller.signal.aborted || !Number.isFinite(share)) return;
          row.sent = Math.min(1, Math.max(row.sent, share)); // what has gone does not come back
          row.look.to({ share: row.sent }, springs.follow, { share: STRIPS_PX });
        },
      });
      if (row.controller !== controller) return;
      if (controller.signal.aborted) throw new DOMException("Stopped", "AbortError");
      Object.assign(row, { state: "done" as State, sent: 1 });
      row.look.to({ share: 1 }, springs.follow, { share: STRIPS_PX });
      tell(`${options.sent}: ${row.file.name}`);
    } catch (error) {
      if (row.controller !== controller) return;
      const stopped = controller.signal.aborted;
      Object.assign(row, { state: (stopped ? "stopped" : "failed") as State, reason: stopped ? "" : error instanceof Error ? error.message : "" });
      tell(`${row.file.name}: ${words(row, row.state)}`);
    }
    row.controller = undefined;
    draw(row);
    emit();
  }

  // ---- adding and taking away
  function add(given: Iterable<File>): readonly File[] {
    if (batch) return enter(given, true); // from the page's listener, while an add is on: what it says is one sentence with the outer one
    batch = [];
    leftOut = 0;
    try {
      return enter(given, false);
    } finally {
      const told = batch;
      batch = undefined;
      if (told.length > 0) status.textContent = told.join(". ");
    }
  }
  /** `inside`: made by the page's listener while another is on. It adds to that one and puts away nothing of what it showed. */
  function enter(given: Iterable<File>, inside: boolean): readonly File[] {
    const files = Array.from(given);
    const taken: Row[] = [];
    if (files.length === 0) return [];
    align();
    if (!inside) {
      refuse();
      // what was refused last time has been read: its line closes as the new one opens
      for (const row of rows.filter(({ state }) => state === "refused")) leave(row);
    }
    let shown = inside ? rows.filter(({ state }) => state === "refused").length : 0; // the lines the outer one has shown count
    for (const file of options.multiple ? files : files.slice(0, 1)) {
      if (rows.some((row) => sameFile(row.file, file))) continue;
      const reason = !takes(accept, file) ? said(options.wrongType, { name: file.name }) : file.size > max ? said(options.tooBig, { name: file.name, max: sizeWords(max, locale) }) : "";
      if (reason) {
        if (!options.multiple && kept().length > 0) {
          // one file at a time, and one is kept: a second line would make the piece taller, so the refusal is said in the place of the drop words,
          // with the name (it stands beside the kept file). That place is an alert: it says it, and nothing else needs to
          refuse(`${shortName(file.name)}: ${reason}`);
          continue;
        }
        tell(`${file.name}: ${reason}`);
        if (shown++ < REFUSED) build(file, "refused", reason);
        else leftOut++;
        continue;
      }
      if (!options.multiple) for (const row of [...rows]) leave(row);
      if (kept().length >= options.maxFiles) leftOut++;
      else taken.push(build(file, "ready"));
    }
    if (leftOut > 0) refuse(kept().length >= options.maxFiles ? said(options.tooMany, { n: String(options.maxFiles), left: String(leftOut) }) : said(options.more, { left: String(leftOut) }));
    if (taken.length > 0) {
      sync();
      if (!sender) tell(taken.map(({ file }) => `${file.name}, ${sizeWords(file.size, locale)}`).join("; "));
      for (const row of taken) void send(row);
      emit();
    }
    return taken.map(({ file }) => file);
  }

  /** Its line closes from wherever it is, and then it is gone. Nothing in it can be pressed meanwhile. */
  function leave(row: Row): void {
    row.controller?.abort();
    row.controller = undefined;
    rows.splice(rows.indexOf(row), 1);
    relabel();
    row.item.setAttribute("inert", "");
    row.look.to({ room: 0 }, springs.sheet, { room: ROOM_PX });
    if (row.look.now.room <= 0) gone(row);
  }
  function gone(row: Row): void {
    if (!lines.includes(row)) return;
    lines.splice(lines.indexOf(row), 1);
    row.life.abort();
    row.item.remove();
  }

  /** Takes lines away as one action: the page hears of it once. */
  function release(targets: readonly Row[]): void {
    if (targets.length === 0) return;
    const mine = targets.some(({ state }) => state !== "refused");
    for (const row of targets) leave(row);
    refuse();
    tell(`${options.removed}: ${targets.map(({ file }) => file.name).join(", ")}`);
    if (!mine) return;
    sync();
    emit();
  }

  /** The field is what the form sends. Where a script can fill it, the list is made to agree with it: after Back, and when it was filled before this ran. */
  function follow(): void {
    const held = Array.from(input.files ?? []);
    if (transfer()) release(kept().filter(({ file }) => !held.some((one) => sameFile(one, file))));
    const fresh = held.filter((one) => !rows.some(({ file }) => sameFile(file, one)));
    if (fresh.length > 0) add(fresh);
  }

  // ---- the person's own hands
  input.addEventListener("change", () => {
    const chosen = Array.from(input.files ?? []);
    const known = kept().map(({ file }) => file);
    const fresh = chosen.filter((file) => !known.some((one) => sameFile(one, file)));
    if (fresh.length > 0 || chosen.length === 0) add(fresh);
    sync(); // what the person chose and we refused is not in the field
  }, { signal });

  list.addEventListener("click", ({ target }) => {
    const row = rows.find(({ element }) => element.contains(target as Element));
    if (!row) return;
    if ((target as Element).closest(".xpui-file-upload__again")) return void send(row);
    if (!(target as Element).closest(".xpui-file-upload__remove")) return;
    const next = rows[rows.indexOf(row) + 1] ?? rows[rows.indexOf(row) - 1];
    release([row]);
    (next?.element.querySelector<HTMLElement>(".xpui-file-upload__remove") ?? input).focus({ preventScroll: true });
  }, { signal });

  // dropping: anywhere on the piece
  let over = 0;
  const hasFiles = (event: DragEvent): boolean => Array.from(event.dataTransfer?.types ?? []).includes("Files");
  root.addEventListener("dragenter", (event) => {
    if (!hasFiles(event)) return;
    event.preventDefault();
    over++;
    root.setAttribute("data-xpui-over", "");
  }, { signal });
  root.addEventListener("dragover", (event) => {
    if (!hasFiles(event)) return;
    event.preventDefault();
    if (event.dataTransfer) event.dataTransfer.dropEffect = "copy";
  }, { signal });
  root.addEventListener("dragleave", (event) => {
    if (!hasFiles(event)) return;
    over = Math.max(0, over - 1);
    if (over === 0) root.removeAttribute("data-xpui-over");
  }, { signal });
  root.addEventListener("drop", (event) => {
    if (!hasFiles(event)) return;
    event.preventDefault();
    over = 0;
    root.removeAttribute("data-xpui-over");
    add(Array.from(event.dataTransfer?.files ?? []));
  }, { signal });

  // pasting a picture from the clipboard is a drop with no place
  root.addEventListener("paste", (event) => {
    const files = Array.from(event.clipboardData?.files ?? []);
    if (files.length === 0) return;
    event.preventDefault();
    add(files);
  }, { signal });

  // a form that is put back, and a page that is shown again: the field is what it sends
  onReset(root, signal, () => [input], () => release([...rows]));
  onReturn(root, signal, follow);
  follow(); // chosen before this ran, or kept from an earlier copy

  signal.addEventListener("abort", () => {
    for (const row of lines) {
      row.controller?.abort();
      row.item.remove();
    }
    lines.length = rows.length = 0;
    list.prepend(prototype);
    list.removeAttribute("role");
    for (const name of ["dot", "seam", "full"]) root.style.removeProperty(`--xpui-file-upload-${name}`);
    for (const side of ["left", "top"]) surface.style.removeProperty(`--xpui-file-upload-${side}`);
    for (const name of ["data-xpui-wrong", "data-xpui-over"]) root.removeAttribute(name);
    input.removeAttribute("aria-invalid");
    if (described === null) input.removeAttribute("aria-describedby");
    else input.setAttribute("aria-describedby", described);
    sentenceOf.textContent = "";
    status.textContent = "";
  });

  /** One line: its id, or what it is called when only one line is. Some work is for some lines only (`can`). */
  const pick = (target: string | File, can: (row: Row) => boolean = () => true): Row | undefined => {
    const named = rows.filter((row) => (typeof target === "string" ? row.id === target || row.file.name === target : row.file === target || sameFile(row.file, target)));
    const own = named.find((row) => row.id === target);
    const fits = named.filter(can);
    return own && can(own) ? own : fits.length === 1 && !own ? fits[0] : undefined;
  };

  return {
    /** The function that sends one file, and says how far it has got: `(file, { progress, signal }) => Promise`. Files that wait are sent at once. */
    send(next: Sender | undefined): void {
      sender = next;
      for (const row of rows) if (row.state === "ready") void send(row);
    },
    /** As if they had been chosen: the ones that fit are listed, and the sentence says what did not. Returns the ones that were taken. */
    add: (files: Iterable<File>): readonly File[] => add(files),
    files: (): readonly Listed[] => listed(),
    /** `retry`, `stop` and `remove` take the id from `files()`, the `File`, or a name that only one line has. They say whether they did something. */
    retry: (target: string | File): boolean => {
      const row = pick(target, ({ state }) => state === "failed" || state === "stopped");
      if (row) void send(row);
      return row !== undefined;
    },
    stop: (target: string | File): boolean => {
      const row = pick(target, ({ state }) => state === "sending");
      row?.controller?.abort();
      return row !== undefined;
    },
    remove: (target: string | File): boolean => {
      const row = pick(target);
      if (row) release([row]);
      return row !== undefined;
    },
    clear: (): void => release([...rows]),
  };
});
