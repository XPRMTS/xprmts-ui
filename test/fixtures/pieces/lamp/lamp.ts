import { animateSpring, createMount } from "../../../../src/core/runtime/index.ts";
import { springs } from "../../../../src/tokens/motion.ts";
import type { Spring } from "../../../../src/core/spring.ts";

export interface LampOptions {
  /** The level the lamp rises to, 0 to 1. */
  brightness: number;
  spring: Spring;
}

export const defaults: LampOptions = { brightness: 0.8, spring: springs.settle };

/** A press turns the light on or off. It rises and falls on a spring, and a second press catches it in flight. */
export const mount = createMount(defaults, ({ root, options, motion, signal }) => {
  const button = root.querySelector("button")!;
  let running: ReturnType<typeof animateSpring> | undefined;
  let level = 0;

  function show(value: number): void {
    level = value;
    root.style.setProperty("--xpui-lamp-level", value.toFixed(3));
  }
  signal.addEventListener("abort", () => root.style.removeProperty("--xpui-lamp-level"));

  const isOn = (): boolean => button.getAttribute("aria-pressed") === "true";

  function set(on: boolean): void {
    button.setAttribute("aria-pressed", String(on));
    const to = on ? options.brightness : 0;
    const velocity = running?.stop().velocity ?? 0;
    running = undefined;
    if (motion.reduced) show(to);
    else running = animateSpring(options.spring, { from: level, to, velocity, signal, onFrame: show });
  }

  button.addEventListener("click", () => set(!isOn()), { signal });
  motion.onChange((reduced) => {
    if (reduced && running) set(isOn()); // stillness asked for in mid-flight: be there already
  });
  return { set };
});
