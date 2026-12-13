/**
 * Small pictures of large files. A photo of 48 megapixels takes a quarter of a second to read and to shrink, so that is done in
 * a worker, one after another, and the page gets only the small one. Where a page allows no worker it is done here.
 */

/** Three times the place it has at the normal spacing, so that it is sharp on every screen. It fills its place, and is cropped, never stretched. */
const WIDTH = 288;
const HEIGHT = 192;

const SMALL = `async (file) => {
  const whole = await createImageBitmap(file);
  const by = Math.min(whole.width / ${WIDTH}, whole.height / ${HEIGHT});
  const [w, h] = [Math.max(1, Math.round(${WIDTH} * by)), Math.max(1, Math.round(${HEIGHT} * by))];
  try {
    return await createImageBitmap(whole, Math.round((whole.width - w) / 2), Math.round((whole.height - h) / 2), w, h, { resizeWidth: ${WIDTH}, resizeHeight: ${HEIGHT}, resizeQuality: "high" });
  } finally {
    whole.close();
  }
}`;
/**
 * The page gets a copy, and only then the worker lets go of its own. Never hand the bitmap over (`[bitmap]` as the second argument): Safari's
 * engine leaves it in the worker's memory, draws the next picture into it, and a line then shows another file's picture.
 */
const WORK = `const small = ${SMALL};
let before = Promise.resolve();
onmessage = ({ data: [id, file] }) => {
  before = before.then(() => small(file)).then((bitmap) => {
    postMessage([id, bitmap]);
    bitmap.close();
  }, () => postMessage([id]));
};`;

/** The same as in the worker, on the page itself. */
async function here(view: Window & typeof globalThis, file: File): Promise<ImageBitmap | undefined> {
  try {
    return await view.createImageBitmap(file, { resizeWidth: WIDTH * 2, resizeQuality: "medium" });
  } catch {
    return undefined; // a file called .png that is not one
  }
}

/** Gives a function that makes the small picture of a file, or nothing where it is none. The worker lives only while there is work. */
export function createThumbs(view: Window & typeof globalThis, signal: AbortSignal): (file: File) => Promise<ImageBitmap | undefined> {
  const waiting = new Map<number, { readonly file: File; readonly done: (bitmap: ImageBitmap | undefined) => void }>();
  let worker: Worker | undefined;
  let address = "";
  let refused = false;
  let count = 0;

  const end = (): void => {
    worker?.terminate();
    worker = undefined;
    if (address) view.URL.revokeObjectURL(address);
    address = "";
  };
  signal.addEventListener("abort", end);

  function start(): Worker | undefined {
    if (refused || !view.Worker || !view.URL?.createObjectURL) return undefined;
    address = view.URL.createObjectURL(new view.Blob([WORK], { type: "text/javascript" }));
    try {
      const made = new view.Worker(address);
      made.onmessage = ({ data: [id, bitmap] }: MessageEvent<[number, ImageBitmap | undefined]>) => {
        waiting.get(id)?.done(bitmap);
        waiting.delete(id);
        if (waiting.size === 0) end();
      };
      made.onerror = () => {
        refused = true; // the page's own rules allow no worker
        end();
        for (const { file, done } of waiting.values()) void here(view, file).then(done);
        waiting.clear();
      };
      return made;
    } catch {
      refused = true;
      return undefined;
    }
  }

  return (file) => {
    if (!view.createImageBitmap) return Promise.resolve(undefined);
    worker ??= start();
    if (!worker) return here(view, file);
    return new Promise((done) => {
      waiting.set(++count, { file, done });
      worker!.postMessage([count, file]);
    });
  };
}
