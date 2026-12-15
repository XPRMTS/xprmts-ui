import type { Demo } from "../../core/demo.ts";
import type { mount } from "./viewfinder-frame.ts";

type Frame = ReturnType<typeof mount>;

export const demo: Demo<Frame> = {
  answer: { none: "The marks only show where attention is: nothing is asked of the page, and nothing comes back." },
  /** The marks travel to "Notes" and back to "Pieces", once. No focus moves, nothing is announced and no link is followed. */
  async play(frame, { wait }) {
    const notes = frame.root.querySelector<HTMLElement>('a[href="#notes"]') ?? frame.root.querySelectorAll<HTMLElement>("a")[2];
    if (!notes) return;
    await wait(500);
    frame.show(notes);
    await wait(1100);
    frame.reset();
    await wait(900);
  },
  connect: { none: "It needs no work of yours. The marks follow the pointer, the keyboard and whatever your page marks as chosen with aria-current." },
  rest: (frame) => frame.reset(),
};
