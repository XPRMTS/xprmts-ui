import { announce, prepareAnnounce } from "../../behaviours/announce.ts";
import { onReset, onReturn } from "../../behaviours/form-reset.ts";
import { createLight } from "../../behaviours/light.ts";
import { millisecondsOf } from "../../behaviours/springs.ts";
import { onTouch, type Point } from "../../behaviours/touch.ts";
import { createMount } from "../../core/runtime/index.ts";
import { times } from "../../tokens/motion.ts";
import { mountButtons } from "../button/inside.ts";
import { mount as mountChecks } from "../checkbox/checkbox.ts";
import { arrange, pin, strike } from "./markup.ts";

export const defaults = { undoMs: 6000 };
export const CHANGE = "xpui-task-list-change";

export const mount = createMount(defaults, (context) => {
  const { root, options, signal, motion } = context;
  const list = root.querySelector<HTMLElement>(".xpui-task-list__items")!;
  const count = root.querySelector<HTMLElement>(".xpui-task-list__count")!;
  const button = root.querySelector<HTMLButtonElement>(".xpui-task-list__undo")!;
  const checks = mountChecks(list);
  signal.addEventListener("abort", checks.destroy);
  mountButtons(root, signal);
  prepareAnnounce(context);

  const boxes = [...list.querySelectorAll<HTMLInputElement>("input")];
  let last = 0;
  const tasks = boxes.map((box, index) => {
    const label = box.closest("label")!;
    const title = label.querySelector<HTMLElement>(".xpui-task-list__title")!;
    const home = Number(box.getAttribute("data-xpui-order") ?? index);
    const rank = index + (box.hasAttribute("checked") ? boxes.length : 0);
    return { box, label, title, home, rank, next: rank, over: new Set<number>(), waiting: false, line: strike(context, title) };
  });
  type Task = typeof tasks[number];
  const flush = arrange(context, list, tasks);
  const waits = new Map<Task, ReturnType<typeof setTimeout>>();
  let recent: { task: Task; rank: number; done: boolean } | undefined;
  let expiry: ReturnType<typeof setTimeout> | undefined;

  function forget(): void {
    clearTimeout(expiry);
    recent = undefined;
    button.setAttribute("inert", "");
  }
  function expire(): void {
    clearTimeout(expiry);
    expiry = setTimeout(() => {
      if (!button.matches(":focus-within")) forget();
    }, Math.max(0, options.undoMs));
  }
  function total(): string {
    count.textContent = `${boxes.filter((box) => box.checked).length} of ${boxes.length} done`;
    return count.textContent;
  }
  function free(task: Task): void {
    clearTimeout(waits.get(task));
    waits.delete(task);
    task.waiting = false;
  }
  function change(task: Task, press?: Point, back?: number): void {
    const { box, title } = task;
    const done = box.checked;
    const undoing = back !== undefined;
    const pace = root.ownerDocument.defaultView!.getComputedStyle(root).getPropertyValue("--xpui-time-base");
    task.line(done, false, press);
    free(task);
    if (!undoing) {
      recent = { task, rank: task.next, done: !done };
      button.removeAttribute("inert");
      expire();
      if (!motion.reduced) {
        task.waiting = true;
        waits.set(task, setTimeout(() => { free(task); flush(); }, millisecondsOf(pace) ?? times.base));
      }
    }
    task.next = back ?? (done ? ++last : task.home);
    flush();
    if (undoing && button.matches(":focus-within")) box.focus({ preventScroll: true });
    if (undoing) forget();
    const result = total();
    const state = box.matches(":focus") ? "" : `${title.textContent}, ${done ? "done" : "to do"}. `;
    announce(root, state + result);
    root.dispatchEvent(new CustomEvent(CHANGE, { bubbles: true, detail: { value: box.value, done } }));
  }

  function undo(): void {
    if (!recent || signal.aborted) return;
    const { task, done, rank } = recent;
    task.box.checked = done;
    checks.refresh();
    change(task, undefined, rank);
  }
  button.addEventListener("click", undo, { signal });
  button.addEventListener("mousedown", (event) => event.preventDefault(), { signal });
  button.addEventListener("pointerenter", () => clearTimeout(expiry), { signal });
  button.addEventListener("pointerleave", () => { if (recent) expire(); }, { signal });
  button.addEventListener("blur", () => { if (recent) expire(); }, { signal });
  root.addEventListener("keydown", (event) => {
    if (event.repeat && event.key === "Enter") event.preventDefault();
    if (!recent || event.isComposing || event.shiftKey || event.altKey || !(event.ctrlKey || event.metaKey) || event.key.toLowerCase() !== "z") return;
    event.preventDefault();
    if (!event.repeat) undo();
  }, { signal });

  for (const task of tasks) {
    const { label, box } = task;
    const light = createLight([{ layer: label }], signal);
    let point: Point | undefined;
    pin(task, signal, flush);
    onTouch(label, signal, {
      press(at) { point = at; light.hold(at); },
      release(done) { if (!done) point = undefined; light.leave(); },
    });
    // A label normally moves focus to the box after a tap. Keep the native click without pinning it there.
    label.addEventListener("click", (event) => {
      if (event.target === box || !event.detail || event.defaultPrevented) return;
      event.preventDefault();
      point ??= event;
      box.click();
      point = undefined;
    }, { signal });
    box.addEventListener("keydown", () => { point = undefined; }, { signal });
    box.addEventListener("change", () => { change(task, point); point = undefined; }, { signal });
  }

  function restore(): void {
    forget();
    for (const task of tasks) {
      free(task);
      task.line(task.box.checked, true);
      task.next = task.home + (task.box.checked ? boxes.length : 0);
    }
    last = boxes.length * 2;
    total();
    flush(true);
  }
  motion.onChange((reduced) => {
    if (!reduced) return;
    for (const task of waits.keys()) free(task);
    flush();
  });
  onReset(root, signal, () => boxes, restore);
  onReturn(root, signal, restore);
  restore();
  root.setAttribute("data-xpui-ready", "");
  signal.addEventListener("abort", () => {
    forget();
    for (const timer of waits.values()) clearTimeout(timer);
    root.removeAttribute("data-xpui-ready");
  });
  return { undo };
});
