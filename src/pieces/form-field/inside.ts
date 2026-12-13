import { mount } from "./form-field.ts";

/** Mounts every field inside an element, in their order, for as long as the piece around them lives. */
export const mountFields = (root: ParentNode, signal: AbortSignal): ReturnType<typeof mount>[] =>
  Array.from(root.querySelectorAll<HTMLElement>(".xpui-form-field"), (field) => {
    const copy = mount(field);
    signal.addEventListener("abort", copy.destroy);
    return copy;
  });
