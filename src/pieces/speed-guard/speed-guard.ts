import { watchSpeed, type Level, type Why } from "../../behaviours/speed.ts";
import { createMount } from "../../core/runtime/index.ts";

export const defaults = {};

/**
 * What the speed guard allows here and now, as one second of film at each level: the row of this browser's level is marked with
 * `aria-current`, and the stylesheet gives it the accent. It runs nothing and times nothing: it asks like any piece, and only hears
 * when the answer changes (a phone, less motion or Save-Data, or a grain on the same page that has been told its frames are slow).
 */
export const mount = createMount(defaults, ({ root, motion, signal }) => {
  const speed = watchSpeed(root, signal, motion);
  const show = (level: Level): void => {
    for (const row of root.querySelectorAll<HTMLElement>(".xpui-speed-guard__level")) {
      if (row.getAttribute("data-xpui-level") === level) row.setAttribute("aria-current", "true");
      else row.removeAttribute("aria-current");
    }
  };
  show(speed.level);
  speed.onChange(show);
  return {
    /** The level this browser runs here, and why. */
    level: (): { readonly level: Level; readonly why: Why } => ({ level: speed.level, why: speed.why }),
  };
});
