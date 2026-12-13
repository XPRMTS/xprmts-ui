import type { Demo } from "../../core/demo.ts";
import type { mount } from "./film-grain.ts";

type Grain = ReturnType<typeof mount>;

export const demo: Demo<Grain> = {
  answer: { none: "Grain says nothing back: it takes no pointer and no key." },
  play: { none: "It is already moving, a frame at a time, wherever someone can see it. On the start page card, a real pointer pulls the cut; nothing else is played." },
  connect: { none: "It needs no work of yours. Put the element on the page, and its script starts it where the grain can be seen." },
  /** The card's cut goes back to the middle. */
  rest: (grain) => grain.pull(),
};
