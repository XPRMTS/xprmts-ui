/** What to do in every mounted group once another one has let go of its name. */
const others = new Set<() => void>();

/**
 * Radio buttons with one name are one question, also across two pieces: choosing in one empties the other. In a form the name is
 * what is sent, so there it stays, and two with one name are the page's mistake. Without a form it only holds the rows together,
 * and the second piece gets a name of its own. The first gets back what was taken from it.
 */
export function keepApart(list: HTMLElement, inputs: () => readonly HTMLInputElement[], signal: AbortSignal, put: () => void): void {
  let last = inputs().find(({ checked }) => checked)?.value;
  list.addEventListener("input", () => void (last = inputs().find(({ checked }) => checked)?.value), { signal, capture: true });
  const restore = (): void => {
    const own = inputs();
    if (own.some(({ checked }) => checked)) return;
    const lost = own.find(({ value, defaultChecked }) => (last === undefined ? defaultChecked : value === last));
    if (!lost) return;
    lost.checked = true;
    put();
  };

  const [first] = inputs();
  if (first?.name && !first.form) {
    const around = Array.from((list.getRootNode() as ParentNode).querySelectorAll<HTMLInputElement>('input[type="radio"]'));
    const taken = new Set(around.filter((one) => !one.form && !list.contains(one)).map(({ name }) => name));
    if (taken.has(first.name)) {
      let n = 2;
      while (taken.has(`${first.name}-${n}`)) n++;
      const name = `${first.name}-${n}`;
      for (const one of inputs()) one.name = name;
      restore();
      for (const tell of others) tell();
    }
  }
  others.add(restore);
  signal.addEventListener("abort", () => others.delete(restore));
}
