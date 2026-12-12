import type { Point } from "./touch.ts";

/** A layer that can be lit, and what it is filled with: the deep block, the accent, or anything quiet. */
export interface Lit {
  readonly layer: HTMLElement;
  readonly on?: "block" | "accent";
}

export interface Light {
  /** Comes up under a point, or in the middle, and spreads for as long as it is held. */
  hold(at?: Point): void;
  /** Goes where the finger goes. */
  follow(at: Point): void;
  /** Goes out: in its place, or running to the end of the layer, where things go on. */
  leave(towards?: "start" | "end"): void;
}

/**
 * The light from under a finger. Only for things that can be pressed. It is drawn in every layer at once, so it crosses a
 * cut. Each press has a light of its own: one that is still going out stays where it was. The layers need a position, and
 * their own way to cut off what goes over the edge.
 */
export function createLight(layers: readonly Lit[], signal: AbortSignal): Light {
  let held: { readonly light: HTMLElement; readonly layer: HTMLElement }[] = [];

  function place(at?: Point): void {
    for (const { light, layer } of held) {
      const box = layer.getBoundingClientRect();
      light.style.setProperty("--xpui-light-x", at ? `${at.clientX - box.left}px` : "50%");
      light.style.setProperty("--xpui-light-y", at ? `${at.clientY - box.top}px` : "50%");
    }
  }

  function leave(towards?: "start" | "end"): void {
    for (const { light, layer } of held) {
      if (towards) {
        const box = layer.getBoundingClientRect();
        const spot = light.getBoundingClientRect();
        const toRight = (towards === "end") === (layer.ownerDocument.defaultView?.getComputedStyle(layer).direction !== "rtl");
        light.style.setProperty("--xpui-light-run", `${(toRight ? box.right : box.left) - (spot.left + spot.right) / 2}px`);
      }
      light.setAttribute("data-xpui-lit", "gone");
      void Promise.allSettled(light.getAnimations().map(({ finished }) => finished)).then(() => light.remove());
    }
    held = [];
  }

  signal.addEventListener("abort", () => {
    for (const { layer } of layers) for (const light of layer.querySelectorAll(".xpui-light")) light.remove();
  });

  return {
    hold(at) {
      leave();
      held = layers.map(({ layer, on }) => {
        const light = layer.ownerDocument.createElement("span");
        light.className = "xpui-light";
        light.ariaHidden = "true";
        if (on) light.setAttribute("data-xpui-on", on);
        layer.prepend(light);
        return { light, layer };
      });
      place(at);
      for (const { light } of held) {
        void light.offsetWidth; // seen dark once, so that it has something to come up from
        light.setAttribute("data-xpui-lit", "held");
      }
    },
    follow: place,
    leave,
  };
}
