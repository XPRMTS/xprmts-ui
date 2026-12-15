import type { Demo } from "../../core/demo.ts";
import type { mount } from "./audio-player.ts";

export const demo: Demo<ReturnType<typeof mount>> = {
  answer: { none: "The sound itself answers." },
  play: { none: "Nothing sounds before someone presses." },
  connect: { none: "The audio element in the markup is the whole connection: it has the file, and the browser's own events." },
  rest() {},
};
