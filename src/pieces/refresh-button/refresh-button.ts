import { watchSeen } from "../../behaviours/seen.ts";
import { createSprings, millisecondsOf } from "../../behaviours/springs.ts";
import { createMount, everyFrame } from "../../core/runtime/index.ts";
import { LANDS_PX, springMotion } from "../../core/spring.ts";
import { springs, times } from "../../tokens/motion.ts";
import { mount as mountButton } from "../button/button.ts";
import { createLead } from "./lead.ts";
import { strokeAt } from "./stroke.ts";
import { createWords } from "./words.ts";

export const defaults = { holdMs: 1000 };
export const CHECK = "xpui-refresh-button-check";
export const FAILURE = "Refresh failed, so try again.";
const STATE = "data-xpui-state";
const speed = 1000 / times.enter; // turns per second
const rim = 64; // pixels travelled in one turn, allowing for the arrowhead

export const mount = createMount(defaults, ({ root, options, motion, signal }) => {
  const part = <T extends Element = HTMLElement>(name: string): T => root.querySelector<T>(`.xpui-refresh-button__${name}`)!;
  const button = part<HTMLButtonElement>("button");
  const arrow = part<SVGElement>("arrow");
  const result = part("result"), reason = part("reason"), said = part("said");
  const holdMs = options.holdMs > 0 ? options.holdMs : defaults.holdMs;
  const shows = mountButton(button, { holdMs });
  button.removeAttribute("disabled");
  let timer: ReturnType<typeof setTimeout> | undefined;
  let ticket = 0;
  let checking = false;
  let landed: (() => void) | undefined;
  let seen = true, ticking = false;
  let pace = 1, turn = 0, velocity = 0, elapsed = 0;
  let accelerate: ReturnType<typeof springMotion>;
  let brake: ((seconds: number) => number) | undefined;

  const lead = createLead(root, part("words"), arrow, part("result"), part);
  const cut = createWords({ root, motion, signal }, part("words"), { ready: part("ready"), working: part("working"), done: part("result"), failed: part("failed") });
  // The arrow's one stroke. 0 is the arrow, 1 the tick; 16 is how many pixels of the 16 by 16 sign one unit is.
  const stroke = part<SVGPathElement>("stroke");
  const ink = createSprings({ root, motion, signal }, { tick: 0 }, ({ tick }) => stroke.setAttribute("d", strokeAt(tick)));
  const tick = (to: 0 | 1): void => ink.to({ tick: to }, springs.turn, { tick: 16 });

  function upright(): void {
    turn = velocity = 0;
    brake = undefined;
    arrow.style.removeProperty("transform");
    const tell = landed;
    landed = undefined;
    tell?.();
  }

  function step(seconds: number): boolean {
    const dt = seconds * pace;
    elapsed += dt;
    if (brake) {
      const next = brake(elapsed);
      // Even if a frame was late, leave less than half a pixel for the last one.
      if (next < 1) turn = next;
      else if ((1 - turn) * rim <= LANDS_PX) upright();
      else turn = 1 - LANDS_PX / rim;
    } else if (checking && seen && !motion.reduced) {
      const next = accelerate(Math.max(0, elapsed)).value;
      turn = (turn + dt * (velocity + next) / 2) % 1;
      velocity = next;
    } else return (ticking = false);
    if (turn || checking) arrow.style.transform = `rotate(${turn}turn)`;
    return (ticking = checking || !!brake);
  }

  function spin(): void {
    if (!checking || !seen || motion.reduced) return;
    const time = root.ownerDocument.defaultView?.getComputedStyle(root).getPropertyValue("--xpui-time-micro");
    pace = times.micro / (millisecondsOf(time ?? "") || times.micro);
    // If the page answers before "Refresh" fades out, there is no turn to finish.
    elapsed = velocity ? 0 : -times.press / 1000;
    brake = undefined;
    accelerate = springMotion(springs.turn, { from: velocity, to: speed });
    if (!ticking) everyFrame(step, signal);
    ticking = true;
  }

  // A cubic from the current angle and speed to one whole turn at rest. With only a
  // little way left, shorten the time so the arrow never overshoots or backs up.
  function finish(after?: () => void): void {
    checking = false;
    landed = after;
    if (!turn || !seen || motion.reduced) return upright();
    const from = turn, left = 1 - turn, initial = velocity;
    const duration = Math.min(times.base / 1000, 2 * left / initial);
    elapsed = 0;
    brake = (seconds) => {
      if (seconds >= duration) return 1;
      const t = seconds / duration;
      // A new check during reset takes over at this speed.
      velocity = (1 - t) * (6 * left * t / duration + initial * (1 - 3 * t));
      return from + left * t * t * (3 - 2 * t) + initial * duration * t * (1 - t) ** 2;
    };
  }

  function answer(id: number, failed: boolean, given?: string): void {
    if (!checking || id !== ticket || signal.aborted) return;
    const text = given?.trim() || (failed ? FAILURE : "Updated");
    finish(() => {
      (failed ? reason : result).textContent = text;
      lead.place(failed ? "failed" : "done");
      cut.show(failed ? "failed" : "done");
      if (!failed) tick(1);
      root.setAttribute(STATE, failed ? "failed" : "done");
      said.textContent = text;
      if (failed) return shows.fail();
      shows.done();
      timer = setTimeout(reset, holdMs);
    });
  }

  /** Give it a promise, or keep this check's own done and fail for later. */
  function start(work?: PromiseLike<string>) {
    if (checking || landed || signal.aborted) return;
    const id = ++ticket;
    const done = (words?: string): void => answer(id, false, words);
    const fail = (words?: string): void => answer(id, true, words);
    checking = true;
    spin();
    clearTimeout(timer);
    said.textContent = "";
    root.setAttribute(STATE, "working");
    shows.setWorking(true);
    lead.place("working");
    cut.show("working");
    tick(0);
    if (work) void Promise.resolve(work).then(done, () => fail());
    return { done, fail };
  }

  function reset(): void {
    clearTimeout(timer);
    landed = undefined;
    if (checking) finish();
    shows.reset();
    lead.place("ready");
    cut.show("ready");
    tick(0);
    said.textContent = "";
    root.removeAttribute(STATE);
  }

  motion.onChange((reduced) => reduced ? upright() : spin());
  watchSeen(root, signal, (on) => {
    if (seen === on) return;
    seen = on;
    if (seen) spin();
    else upright();
  });
  button.addEventListener("keydown", (event) => {
    if (event.repeat && (event.key === "Enter" || event.key === " ")) event.preventDefault();
  }, { signal });
  button.addEventListener("click", () => root.dispatchEvent(new CustomEvent(CHECK, { bubbles: true })), { signal });
  signal.addEventListener("abort", () => {
    checking = false;
    reset();
    upright();
    shows.destroy();
    lead.destroy();
    button.setAttribute("disabled", "");
    result.textContent = "";
    reason.textContent = FAILURE;
  });
  return {
    start, reset: () => { if (!signal.aborted) reset(); },
    done: (words?: string) => answer(ticket, false, words),
    fail: (words?: string) => answer(ticket, true, words),
  };
});
