import { watchHand } from "./hand.ts";
import { MOTION_ATTRIBUTE, watchMotion, type Motion } from "./motion.ts";
import { readOptions, withGiven } from "./options.ts";

export interface PieceContext<Options> {
  readonly root: HTMLElement;
  /** The module's defaults, then the root's data attributes, then what `mount` was given. */
  readonly options: Readonly<Options>;
  readonly motion: Motion;
  /**
   * Aborts when the piece is destroyed. Give it to every listener (`addEventListener(type, fn, { signal })`) and every
   * animation, and clean up anything else on its `abort` event.
   */
  readonly signal: AbortSignal;
}

export type Mounted<Api> = Api & { readonly root: HTMLElement; destroy(): void };

export type MountOptions<Options> = Partial<Options> & {
  /** "reduced" keeps this copy still whatever the visitor's setting. It never turns motion on for someone who asked for less. */
  readonly motion?: "auto" | "reduced";
};

export type Mount<Options, Api> = (root: HTMLElement, options?: MountOptions<Options>) => Mounted<Api>;

/**
 * Turns a piece's setup into its `mount`. Every copy on a page gets its own context, mounting the same element twice
 * returns the first copy, and `destroy` leaves nothing running.
 */
export function createMount<Options extends object, Api extends object>(
  defaults: Options,
  setup: (context: PieceContext<Options>) => Api,
): Mount<Options, Api> {
  const mounted = new WeakMap<HTMLElement, Mounted<Api>>();

  return (root, { motion, ...given } = {}) => {
    const existing = mounted.get(root);
    if (existing) return existing;

    const life = new AbortController();
    const { signal } = life;
    if (motion === "reduced" && !root.hasAttribute(MOTION_ATTRIBUTE)) {
      // written to the element, because the piece's CSS has to hear it too
      root.setAttribute(MOTION_ATTRIBUTE, motion);
      signal.addEventListener("abort", () => root.removeAttribute(MOTION_ATTRIBUTE));
    }

    try {
      const options = withGiven(readOptions(root, defaults), given as Partial<Options>);
      const api = setup({ root, options, motion: watchMotion(root, signal), signal });
      const copy: Mounted<Api> = Object.assign(api, {
        root,
        destroy() {
          life.abort();
          if (mounted.get(root) === copy) mounted.delete(root); // a late second call must not disown the next copy
        },
      });
      watchHand(root, signal);
      mounted.set(root, copy);
      return copy;
    } catch (error) {
      life.abort(); // a setup that fails halfway must not leave its listeners behind
      throw error;
    }
  };
}

/**
 * For the classic script, which has no one to call `mount`: mounts every copy on the page as soon as it is parsed. A copy
 * that fails is reported like any uncaught error, and the rest still mount.
 */
export function autoMount(name: string, mount: (root: HTMLElement) => unknown): void {
  const start = (): void => {
    for (const root of document.querySelectorAll<HTMLElement>(`[data-xpui="${name}"]`)) {
      try {
        mount(root);
      } catch (error) {
        reportError(error);
      }
    }
  };
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", start, { once: true });
  else start();
}
