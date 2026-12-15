import { canSound, chooseSound, hearSound, isSound, playSound, soundChoice, soundOn, type Sound, type SoundChoice } from "../../behaviours/sound.ts";
import { millisecondsOf } from "../../behaviours/springs.ts";
import { createMount } from "../../core/runtime/index.ts";
import { curves } from "../../tokens/motion.ts";

export { SOUND_ATTRIBUTE, SOUND_EVENT, SOUND_KEY, SOUNDS, chooseSound, playSound, soundChoice, soundOn, type Sound, type SoundChoice } from "../../behaviours/sound.ts";

export const defaults = {};

/** The time across a plate, in ms: the kit's longest sound fits, and a shorter one looks it. The light sweeps it in real time. */
export const AXIS_MS = 150;
/** On a plate while its light is up: from the press until the light has gone out. */
export const HEARD_ATTRIBUTE = "data-xpui-heard";
const LEAVE = `cubic-bezier(${curves.leave.join(", ")})`;

/**
 * The kit's card: one plate for each sound, a press plays it. The press is the ask, so it plays whatever the page allows and
 * whatever the visitor chose for the page's own sounds; it plays nothing by itself. While it sounds, what has been heard lights
 * up in the accent, left to right in real time, and then the light goes out. With less motion it lights whole. No timers: the
 * light is two Web Animations, and nothing runs once they have ended.
 *
 * The handle is the page's way to the kit: `play` sounds only where the page allows sound and the visitor turned it on.
 */
export const mount = createMount(defaults, ({ root, motion, signal }) => {
  const page = root.ownerDocument.defaultView ? root.ownerDocument : document;
  const plates = [...root.querySelectorAll<HTMLButtonElement>(".xpui-sound-kit__plate")];
  const able = canSound(page);
  /** The light that is up on a plate: its sweep and its going out. */
  const lit = new Map<HTMLButtonElement, readonly Animation[]>();

  function dark(plate: HTMLButtonElement): void {
    for (const running of lit.get(plate) ?? []) running.cancel();
    lit.delete(plate);
    plate.removeAttribute(HEARD_ATTRIBUTE);
  }

  /**
   * Lights the plate from the start, also when it is lit already: the sound has started over. The sweep keeps the sound's own
   * time, so it is a number and not a token; the light goes out at the page's speed.
   */
  function light(plate: HTMLButtonElement): void {
    const heard = plate.querySelector<HTMLElement>(".xpui-sound-kit__heard");
    if (!heard || typeof heard.animate !== "function") return;
    dark(plate);
    const out = millisecondsOf(page.defaultView!.getComputedStyle(heard).getPropertyValue("--xpui-time-light")) ?? 0;
    const from = motion.reduced ? "inset(0)" : "inset(0 100% 0 0)";
    const running = [
      heard.animate([{ clipPath: from }, { clipPath: "inset(0)" }], { duration: AXIS_MS, easing: "linear", fill: "both" }),
      heard.animate([{ opacity: 1 }, { opacity: 0 }], { duration: out, delay: AXIS_MS, easing: LEAVE, fill: "both" }),
    ];
    lit.set(plate, running);
    plate.setAttribute(HEARD_ATTRIBUTE, "");
    void running[1]!.finished.then(() => lit.get(plate) === running && dark(plate), () => {}); // cancelled: a newer light has the plate
  }

  for (const plate of plates) {
    const sound = plate.getAttribute("data-xpui-sound-name");
    if (!isSound(sound) || !able) continue;
    plate.removeAttribute("disabled");
    plate.addEventListener("click", () => void (hearSound(page, sound) && light(plate)), { signal });
  }
  root.setAttribute("data-xpui-set", "");

  signal.addEventListener("abort", () => {
    root.removeAttribute("data-xpui-set");
    for (const plate of plates) {
      dark(plate);
      plate.setAttribute("disabled", "");
    }
  });

  return {
    /** Plays a sound of the kit where the page allows sound (`data-xpui-sound` on the html element) and the visitor turned it on. Only inside a press. */
    play: (sound: Sound): boolean => !signal.aborted && playSound(page, sound),
    /** What the visitor chose in this browser: `on`, `off` or `unchosen`. */
    get choice(): SoundChoice {
      return soundChoice(page);
    },
    /** Keeps the visitor's choice, from a sound switch of the page's own. `unchosen` forgets it, which is off. */
    choose: (choice: SoundChoice): void => chooseSound(page, choice),
    /** Whether the page's sounds play for this visitor now. */
    get on(): boolean {
      return soundOn(page);
    },
  };
});
