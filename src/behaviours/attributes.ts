/** Takes note of these attributes, and writes them back as they are now when the signal ends. */
export function putBack(signal: AbortSignal, named: readonly (readonly [on: Element | null, ...names: string[]])[]): void {
  const written = named.flatMap(([on, ...names]) => names.map((name) => [on, name, on?.getAttribute(name) ?? null] as const));
  signal.addEventListener("abort", () => {
    for (const [on, name, value] of written) {
      if (value === null) on?.removeAttribute(name);
      else on?.setAttribute(name, value);
    }
  });
}

/**
 * The element's id, for `aria-controls` and the like. Two copies of one markup have the same ids: whichever is mounted while
 * another element has its id gets a number behind it. `putBack` first, and the written one is back in the end.
 */
export function ownId(of: Element): string {
  const { id } = of;
  const others = [...(of.getRootNode() as ParentNode).querySelectorAll("[id]")].filter((other) => other !== of);
  for (let i = 2; others.some((other) => other.id === of.id); i++) of.id = `${id}-${i}`;
  return of.id;
}
