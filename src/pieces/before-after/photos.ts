/** Keep both layers on the old pair until both new files have decoded. */
export function photos(root: HTMLElement, signal: AbortSignal, center: (personal: boolean) => void): void {
  const picker = root.querySelector<HTMLInputElement>(".xpui-before-after__files");
  if (!picker) return;
  const opener = root.querySelector<HTMLButtonElement>(".xpui-before-after__open")!;
  const status = root.querySelector<HTMLElement>(".xpui-before-after__message")!;
  const layers = Array.from(root.querySelectorAll<HTMLElement>(".xpui-before-after__print"));
  const names = Array.from(root.querySelectorAll<HTMLElement>(".xpui-before-after__day span, .xpui-before-after__night span"));
  const stage = root.querySelector<HTMLElement>(".xpui-before-after__stage")!;
  const title = stage.getAttribute("aria-label")!;
  let first: File | undefined;
  let pair: HTMLImageElement[] = [];

  function label(value: string): void {
    opener.title = value;
    opener.setAttribute("aria-label", value);
  }
  function clear(): void {
    for (const image of pair) {
      URL.revokeObjectURL(image.src);
      image.remove();
    }
    pair = [];
    first = undefined;
    root.removeAttribute("data-xpui-photos");
    stage.setAttribute("aria-label", title);
    names.forEach((name, index) => { name.textContent = index ? "Night" : "Day"; });
    label("Compare two images");
    status.textContent = "";
  }

  opener.addEventListener("click", () => {
    if (pair.length) {
      clear();
      center(false);
    } else picker.click();
  }, { signal });
  picker.addEventListener("change", async () => {
    const selected = Array.from(picker.files ?? []);
    picker.value = "";
    if (!selected.length) return;
    const files = first && selected.length === 1 ? [first, ...selected] : selected;
    first = undefined;
    if (files.length === 1 && files[0]!.type.startsWith("image/")) {
      first = files[0];
      status.textContent = "Choose the second image.";
      label("Choose the second image");
      return;
    }
    if (files.length !== 2 || files.some(file => !file.type.startsWith("image/"))) {
      status.textContent = "Choose two image files.";
      label("Compare two images");
      return;
    }
    opener.disabled = true;
    status.textContent = "Opening images…";
    const images = files.map(file => {
      const image = root.ownerDocument.createElement("img");
      image.alt = file.name;
      image.draggable = false;
      image.src = URL.createObjectURL(file);
      return image;
    });
    try {
      await Promise.all(images.map(image => image.decode()));
      if (signal.aborted) return;
      pair = images;
      layers.forEach((layer, i) => layer.append(images[i]!));
      names.forEach((name, i) => { name.textContent = i ? "After" : "Before"; });
      stage.setAttribute("aria-label", "Compare your two images");
      root.setAttribute("data-xpui-photos", "");
      label("Restore landscape");
      status.textContent = "";
      center(true);
    } catch {
      label("Compare two images");
      status.textContent = "Couldn’t open that pair. Try two other images.";
    } finally {
      if (pair !== images) for (const image of images) URL.revokeObjectURL(image.src);
      opener.disabled = false;
    }
  }, { signal });
  signal.addEventListener("abort", clear);
}
