import type { Demo } from "../../core/demo.ts";
import type { mount } from "./ambient-light.ts";

type Ambient = ReturnType<typeof mount>;

export const demo: Demo<Ambient> = {
  answer: { none: "The light says nothing back: it takes no key and no press." },
  play: { none: "It never moves by itself. On the start page card, a pointer coming onto it brings the other work, once." },
  connect: { none: "It needs no work of yours. Put a picture inside it, and its script reads the color when the picture is there." },
  rest: () => {},
};
