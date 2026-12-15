/**
 * Position one highlight behind adjacent choices of different widths. The
 * buttons stay put. CSS can redirect the moving highlight from its current
 * position, even if the next choice is in a different row.
 */
export function choiceTrack(row: HTMLElement, choices: readonly HTMLElement[], signal?: AbortSignal) {
  let current: HTMLElement | undefined;
  const keys = ["--xpui-choice-x", "--xpui-choice-y", "--xpui-choice-width", "--xpui-choice-height"] as const;
  function clear(): void {
    row.removeAttribute("data-xpui-track");
    for (const key of keys) row.style.removeProperty(key);
  }
  function place(move: boolean): void {
    if (!current || !current.offsetWidth) return clear();
    // Offsets are local to the track and ignore the button's pressed scale.
    const box = [current.offsetLeft, current.offsetTop, current.offsetWidth, current.offsetHeight];
    const values = box.map(n => n + "px");
    if (keys.every((key, i) => row.style.getPropertyValue(key) === values[i])) return;
    row.setAttribute("data-xpui-track", move ? "move" : "rest");
    keys.forEach((key, i) => row.style.setProperty(key, values[i]!));
  }
  const observer = new row.ownerDocument.defaultView!.ResizeObserver(() => place(false));
  for (const element of [row, ...choices]) observer.observe(element);
  signal?.addEventListener("abort", () => {
    observer.disconnect();
    clear();
  });
  return (next: HTMLElement | undefined): void => {
    const move = !!current && current !== next;
    current = next;
    place(move);
  };
}

type Choice = HTMLButtonElement | HTMLInputElement;

/** A sideways drag auditions a choice. Only release activates it. The plate goes
 * back on cancellation, and a vertical gesture stays with the page. */
export function choiceInput(row: HTMLElement, choices: readonly Choice[], preview: (index: number) => void, signal?: AbortSignal): void {
  const options = signal ? { signal } : {};
  const selected = () => choices.findIndex(key => key.getAttribute("aria-pressed") === "true" || ("checked" in key && key.checked));
  let grab: { id: number; x: number; y: number; moved: boolean } | undefined;
  const cancel = () => {
    if (grab?.moved) preview(selected());
    grab = undefined;
  };
  row.addEventListener("keydown", event => {
    if (event.key === "Escape") cancel();
    if (event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return;
    // Native radio buttons already handle directional keys.
    const enabled = choices.filter(key => !key.disabled);
    const i = enabled.findIndex(key => key === event.target);
    if (i < 0 || enabled[i]!.type === "radio") return;
    const step = row.matches(":dir(rtl)") ? -1 : 1;
    const cols = enabled.filter(key => key.offsetTop === enabled[i]!.offsetTop).length;
    const moves: Record<string, number> = { ArrowLeft: i - step, ArrowRight: i + step, Home: 0, End: enabled.length - 1 };
    if (cols < enabled.length) {
      moves.ArrowUp = i - cols;
      moves.ArrowDown = i + cols;
    }
    const next = moves[event.key];
    if (typeof next !== "number") return;
    event.preventDefault();
    cancel();
    const key = enabled[(next + enabled.length) % enabled.length]!;
    key.focus({ preventScroll: true });
    key.click();
  }, options);

  function nearest(event: PointerEvent): number {
    let best = -1, distance = Infinity;
    choices.forEach((choice, i) => {
      if (choice.disabled || !choice.offsetWidth) return;
      const { left, top, width, height } = choice.getBoundingClientRect();
      const d = Math.hypot(event.clientX - left - width / 2, event.clientY - top - height / 2);
      if (d < distance) { best = i; distance = d; }
    });
    return best;
  }
  row.addEventListener("pointerdown", event => {
    if (!event.isPrimary || event.button !== 0) return;
    grab = { id: event.pointerId, x: event.clientX, y: event.clientY, moved: false };
  }, options);
  row.addEventListener("pointermove", event => {
    if (!grab || event.pointerId !== grab.id) return;
    if (!event.buttons) return cancel();
    if (!grab.moved) {
      const dx = Math.abs(event.clientX - grab.x), dy = Math.abs(event.clientY - grab.y);
      if (Math.max(dx, dy) < 6) return;
      if (dy > dx) return cancel();
      row.setPointerCapture(event.pointerId);
      grab.moved = true;
    }
    preview(nearest(event));
  }, options);
  row.addEventListener("pointerup", event => {
    if (!grab || event.pointerId !== grab.id) return;
    const moved = grab.moved;
    grab = undefined;
    if (!moved) return;
    const i = nearest(event);
    const key = choices[i];
    if (key && i !== selected()) {
      key.focus({ preventScroll: true });
      key.click();
    }
    preview(selected());
  }, options);
  for (const type of ["pointercancel", "lostpointercapture"] as const) {
    row.addEventListener(type, event => {
      if (grab?.id === event.pointerId && (type === "pointercancel" || event.target === row)) cancel();
    }, options);
  }
}
