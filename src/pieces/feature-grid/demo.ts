import type { Demo } from "../../core/demo.ts";
import { defaults, type mount } from "./feature-grid.ts";

type Grid = ReturnType<typeof mount>;

export const demo: Demo<Grid> = {
  answer: { none: "Nothing is sent or chosen: a cell only shows how its feature works, to whoever looks at it." },
  /** The first cell runs once, as if someone looked at it, and goes back to its still. */
  async play(grid, { wait }) {
    grid.choose(0);
    await wait(defaults.runMs + 700);
    grid.choose(null);
    await wait(500);
  },
  connect: { none: "It needs no lines of yours: write the cells, and the one someone looks at runs by itself." },
  rest: (grid) => grid.choose(null),
};
