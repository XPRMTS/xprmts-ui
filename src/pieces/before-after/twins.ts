import { times } from "../../tokens/motion.ts";
import { mount as mountButton } from "../button/button.ts";
import { mount as mountSwitch } from "../switch/switch.ts";

const SAVE = ".xpui-before-after__save";

/** Brings the parts of both versions to life, and keeps them one thing: what is pressed in one is pressed in the other. */
export function joinTwins(root: HTMLElement, signal: AbortSignal): (percent: number, box?: DOMRect) => void {
  const switches = Array.from(root.querySelectorAll<HTMLElement>(".xpui-switch"), (one) => mountSwitch(one));
  const buttons = Array.from(root.querySelectorAll<HTMLElement>(SAVE), (one) => mountButton(one));
  const inputs = [...root.querySelectorAll<HTMLInputElement>(".xpui-switch__input")];

  root.addEventListener("change", ({ target }) => {
    const turned = inputs.find((one) => one === target);
    // the other one turns as a pressed one does
    if (turned) for (const other of inputs) if (other.checked !== turned.checked) other.click();
  }, { signal });

  // saving: the one button is pressed, and both say so
  let saving: ReturnType<typeof setTimeout> | undefined;
  root.addEventListener("click", (event) => {
    if (!(event.target as HTMLElement).closest?.(SAVE)) return;
    clearTimeout(saving);
    for (const one of buttons) one.setWorking(true);
    saving = setTimeout(() => void buttons.forEach((one) => one.done()), times.enter);
  }, { signal });
  signal.addEventListener("abort", () => {
    clearTimeout(saving);
    for (const one of [...switches, ...buttons]) one.destroy();
  });

  // Keep a single keyboard stop for each action, on its visible copy.
  const saves = root.querySelectorAll<HTMLElement>(SAVE);
  const track = root.querySelector<HTMLElement>(".xpui-switch__box")!;
  let switchCenter = 50;
  return (percent, box) => {
    if (box?.width) {
      const rect = track.getBoundingClientRect();
      switchCenter = 100 * (rect.left + rect.width / 2 - box.left) / box.width;
    }
    for (const [index, input] of inputs.entries()) {
      input.tabIndex = index === (percent >= switchCenter ? 0 : 1) ? 0 : -1;
      saves[index]!.tabIndex = index === (percent >= switchCenter ? 0 : 1) ? 0 : -1;
    }
  };
}
