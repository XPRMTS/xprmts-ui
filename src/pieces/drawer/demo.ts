import type { Demo, Scene } from "../../core/demo.ts";
import type { mount } from "./drawer.ts";

type Drawer = ReturnType<typeof mount>;

/** The file is small and there at once, so it waits a little: otherwise nobody would see that anything was done. */
const WORK_MS = 900;
/** As long as the button says what came out, before the drawer goes. */
const SAYS_MS = 800;

/** A page of the sample: what it says at the top, and its blocks, as left, top, width, height and the token of their colour. */
interface Page {
  readonly title: string;
  readonly blocks: readonly (readonly [number, number, number, number, string])[];
}
const WIDE = 300;
const HIGH = 400;
const PAGES: readonly Page[] = [
  { title: "Relaunch", blocks: [[30, 80, 240, 150, "accent"], [30, 242, 114, 60, "block"], [156, 242, 114, 60, "surface-2"], [30, 330, 240, 6, "bone-2"], [30, 346, 170, 6, "bone-2"]] },
  { title: "Colors", blocks: [[30, 80, 240, 64, "block"], [30, 156, 240, 64, "accent"], [30, 232, 240, 64, "surface-2"]] },
];

type Paint = (token: string) => readonly number[];

/** The colours of the page the drawer is on, as red, green and blue. As on a light ground, because paper is white. */
function paintOf(root: HTMLElement, isGrey: boolean): Paint {
  const page = root.ownerDocument;
  // Paper stays white even when a gallery sets a fixed dark surface.
  const colors = new Map<string, readonly number[]>([["surface", [255, 255, 255]]]);
  return (token) => {
    const cached = colors.get(token);
    if (cached) return cached;
    const probe = page.createElement("i");
    probe.setAttribute("style", `color-scheme: light; color: var(--xpui-${token})`);
    root.append(probe);
    const { color } = page.defaultView!.getComputedStyle(probe);
    probe.remove();
    const [r = 0, g = 0, b = 0] = /^(?:ok|la|lc|color)/.test(color) ? drawnAs(color, page) : (color.match(/[\d.]+/g) ?? []).map(Number);
    const rgb = isGrey ? Array<number>(3).fill(Math.round(0.299 * r + 0.587 * g + 0.114 * b)) : [r, g, b];
    colors.set(token, rgb);
    return rgb;
  };
}

/** A browser writes some colours in other numbers, as in oklab(). What it paints is red, green and blue. */
function drawnAs(color: string, page: Document): number[] {
  const brush = page.createElement("canvas").getContext("2d")!;
  brush.fillStyle = color;
  brush.fillRect(0, 0, 1, 1);
  return [...brush.getImageData(0, 0, 1, 1).data];
}

/** One sheet of paper with one page on it, or all of them side by side. */
interface Sheet {
  readonly wide: number;
  readonly high: number;
  readonly titles: readonly (readonly [number, number, string])[];
  readonly blocks: Page["blocks"];
}

/** For printing the paper is larger than the page, and has marks at its corners to cut along. */
const MARGIN = 24;
function marksOf(left: number, top: number): Page["blocks"] {
  return [left, left + WIDE].flatMap((x, right) =>
    [top, top + HIGH].flatMap((y, below) => [
      [right ? x + 6 : x - 20, y - 0.25, 14, 0.5, "bone"],
      [x - 0.25, below ? y + 6 : y - 20, 0.5, 14, "bone"],
    ] as const),
  );
}

function sheetOf(pages: readonly Page[], isForPrinting: boolean): Sheet {
  const margin = isForPrinting ? MARGIN : 0;
  const step = WIDE + 2 * margin;
  return {
    wide: step * pages.length,
    high: HIGH + 2 * margin,
    titles: pages.map(({ title }, i) => [i * step + margin + 30, margin + 56, title] as const),
    blocks: pages.flatMap(({ blocks }, i) => [
      ...blocks.map(([x, y, width, height, token]) => [i * step + margin + x, margin + y, width, height, token] as const),
      ...(isForPrinting ? marksOf(i * step + margin, margin) : []),
    ]),
  };
}

function svgOf({ wide, high, titles, blocks }: Sheet, scale: number, paint: Paint): string {
  const fill = (token: string): string => `fill="rgb(${paint(token).join()})"`;
  const rects = blocks.map(([x, y, width, height, token]) => `<rect x="${x}" y="${y}" width="${width}" height="${height}" ${fill(token)}/>`).join("");
  const words = titles.map(([x, y, title]) => `<text x="${x}" y="${y}" ${fill("bone")}>${title}</text>`).join("");
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${wide * scale}" height="${high * scale}" viewBox="0 0 ${wide} ${high}" font-family="Helvetica, Arial, sans-serif" font-size="26" font-weight="700"><rect width="100%" height="100%" ${fill("surface")}/>${words}${rects}</svg>`;
}

/** The shortest PDF that every reader opens: a list of objects, and where each of them begins. */
function pdfOf(sheets: readonly Sheet[], paint: Paint): string {
  const objects = ["<< /Type /Catalog /Pages 2 0 R >>", `<< /Type /Pages /Count ${sheets.length} /Kids [${sheets.map((_, i) => `${4 + i * 2} 0 R`).join(" ")}] >>`, "<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold >>"];
  const ink = (token: string): string => `${paint(token).map((c) => (c / 255).toFixed(3)).join(" ")} rg`;
  for (const { wide, high, titles, blocks } of sheets) {
    const words = titles.map(([x, y, title]) => `${ink("bone")} BT /F1 26 Tf ${x} ${high - y} Td (${title}) Tj ET`);
    const rects = blocks.map(([x, y, width, height, token]) => `${ink(token)} ${x} ${high - y - height} ${width} ${height} re f`);
    const drawn = [...words, ...rects].join("\n");
    objects.push(`<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${wide} ${high}] /Resources << /Font << /F1 3 0 R >> >> /Contents ${objects.length + 2} 0 R >>`, `<< /Length ${drawn.length} >>\nstream\n${drawn}\nendstream`);
  }
  let text = "%PDF-1.4\n";
  const starts = objects.map((object, i) => {
    const start = text.length;
    text += `${i + 1} 0 obj\n${object}\nendobj\n`;
    return String(start).padStart(10, "0");
  });
  const list = text.length;
  return `${text}xref\n0 ${objects.length + 1}\n0000000000 65535 f \n${starts.map((start) => `${start} 00000 n \n`).join("")}trailer\n<< /Size ${objects.length + 1} /Root 1 0 R >>\nstartxref\n${list}\n%%EOF\n`;
}

async function pngOf(svg: string, page: Document): Promise<Blob> {
  const picture = new Image();
  picture.src = `data:image/svg+xml,${encodeURIComponent(svg)}`;
  await picture.decode();
  const canvas = page.createElement("canvas");
  canvas.width = picture.naturalWidth;
  canvas.height = picture.naturalHeight;
  canvas.getContext("2d")!.drawImage(picture, 0, 0);
  return new Promise((resolve, reject) => canvas.toBlob((blob) => (blob ? resolve(blob) : reject(new Error("no picture"))), "image/png"));
}

/** What is chosen in the drawer, as a real file. Nothing is sent anywhere: the browser makes it here. */
function settings(root: HTMLElement) {
  const chosen = (name: string): string | undefined => root.querySelector<HTMLInputElement>(`input[name="${name}"]:checked`)?.value;
  const format = chosen("format") ?? "pdf";
  const isForPrinting = chosen("made-for") === "printing";
  const paint = paintOf(root, chosen("color") === "black and white");
  const pages = chosen("pages") === "this page" ? PAGES.slice(0, 1) : PAGES;
  const sheets = format === "pdf" ? pages.map((page) => sheetOf([page], isForPrinting)) : [sheetOf(pages, isForPrinting)];
  const scale = format === "png" ? (isForPrinting ? 4 : 2) : 1;
  return { format, sheets, scale, paint, isForPrinting, name: `Relaunch.${format}` };
}

/** Show the same sheets as the download, including the extra paper around the trim marks. */
export function exportPreview(root: HTMLElement) {
  const { name, format, sheets, scale, paint, isForPrinting } = settings(root);
  const { wide, high } = sheets[0]!;
  const size = format === "pdf" ? `${sheets.length} ${sheets.length === 1 ? "page" : "pages"}` : `${wide * scale} × ${high * scale} px`;
  return { name, size, isForPrinting, images: sheets.map((sheet) => svgOf(sheet, 1, paint)) };
}

async function make(root: HTMLElement): Promise<File> {
  const { name, format, sheets, scale, paint } = settings(root);
  if (format === "pdf") return new File([pdfOf(sheets, paint)], name, { type: "application/pdf" });
  const svg = svgOf(sheets[0]!, scale, paint);
  if (format === "svg") return new File([svg], name, { type: "image/svg+xml" });
  return new File([await pngOf(svg, root.ownerDocument)], name, { type: "image/png" });
}

/** What the page shows of it: one for each drawer. */
const results = new WeakMap<HTMLElement, { readonly part: HTMLElement; readonly address: string }>();

function clear(root: HTMLElement): void {
  const result = results.get(root);
  if (!result) return;
  result.part.remove();
  URL.revokeObjectURL(result.address);
  results.delete(root);
}

/**
 * Under the button that opened the drawer: the file itself, to keep. Nothing around it moves. A drawer that stands in a frame of its
 * own has the button in the middle and cuts off what is outside, so there it is counted from the middle.
 */
function show(root: HTMLElement, file: File): void {
  clear(root);
  const link = root.ownerDocument.createElement("a");
  const address = URL.createObjectURL(file);
  link.setAttribute("href", address);
  link.setAttribute("download", file.name);
  const stands = root.getAttribute("data-xpui-stands") === "true";
  const under = stands ? "place-self: center; translate: 0 calc(var(--xpui-hit) / 2 + 50% + 8px)" : "align-self: end; translate: 0 calc(100% + 8px)";
  link.setAttribute("style", `position: absolute; ${under}; padding-block: 6px; color: var(--xpui-bone); font: 500 14px / 20px var(--xpui-font-sans); white-space: nowrap; text-decoration: underline; text-underline-offset: 3px`);
  link.textContent = `Save ${file.name}, ${Math.max(1, Math.round(file.size / 1024))} KB`;
  root.append(link);
  results.set(root, { part: link, address });
}

/** The site can ask for an ending by its name while the drawer is closed: then it opens first. */
async function begin(drawer: Drawer, wait: (ms: number) => Promise<void>): Promise<void> {
  clear(drawer.root);
  if (!drawer.isOpen) {
    drawer.open();
    await wait(500);
  }
  drawer.button?.setWorking(true);
  await wait(WORK_MS);
}
const well: Scene<Drawer> = async (drawer, { wait }) => {
  await begin(drawer, wait);
  if (!drawer.isOpen) return; // somebody has closed it: then no file is wanted any more
  let file: File;
  try {
    file = await make(drawer.root);
  } catch {
    return drawer.fail("The file could not be made. Nothing has changed.");
  }
  drawer.button?.done();
  await wait(SAYS_MS);
  drawer.close();
  show(drawer.root, file);
  await wait(400);
};
const badly: Scene<Drawer> = async (drawer, { wait }) => {
  await begin(drawer, wait);
  drawer.fail("That did not work. Nothing has changed.");
};

export const demo: Demo<Drawer> = {
  answer: { on: "xpui-drawer-send", endings: { Exported: well, "Try again": badly }, fails: "Try again" },
  play: { none: "It opens over the page, and only someone who presses its button asks for that." },
  connect: `// in a <script type="module">, so that it runs after the drawer's own script
const drawer = XPUI.drawer.mount(document.querySelector(".xpui-drawer"));
const status = document.querySelector("#status"); // <p id="status" role="status"></p>

drawer.root.addEventListener("xpui-drawer-send", async ({ detail }) => {
  drawer.button.setWorking(true); // it stays open. Without this it closes at once
  try {
    await send(detail.form); // your own work, with new FormData(form) for what is in it
    drawer.button.done();
    drawer.close(); // around an open drawer the page is silent, so this first
    status.textContent = "Done"; // for a screen reader, and show on the page what came of it
  } catch {
    drawer.fail("That did not work. Nothing has changed."); // it stands in the drawer, and is read out
  }
});`,
  rest(drawer) {
    clear(drawer.root);
    const stands = drawer.root.getAttribute("data-xpui-stands") === "true";
    if (drawer.isOpen && !stands) drawer.close();
    if (!drawer.isOpen && stands) drawer.open();
  },
};
