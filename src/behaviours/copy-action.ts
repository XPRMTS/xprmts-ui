export interface CopyState {
  readonly status: "idle" | "pending" | "copied" | "failed";
  readonly text: string;
}

interface CopyOptions {
  onChange(state: CopyState): void;
  holdMs?: number;
  write?(text: string): Promise<void>;
}

/** Call reset when the selection changes. A late browser reply belongs to the old selection. */
export function createCopyAction({
  onChange,
  holdMs = 1800,
  write = (text) => navigator.clipboard.writeText(text),
}: CopyOptions) {
  let version = 0;
  let pending = false;
  let destroyed = false;
  let timer: ReturnType<typeof setTimeout> | undefined;

  function reset() {
    version++;
    clearTimeout(timer);
    pending = false;
    if (!destroyed) onChange({ status: "idle", text: "" });
  }

  async function copy(text: string): Promise<void> {
    if (pending || destroyed) return;
    const mine = ++version;
    pending = true;
    clearTimeout(timer);
    onChange({ status: "pending", text });
    if (mine !== version) return;
    try {
      // The browser needs the original user gesture. Do not wait for animation.
      await write(text);
    } catch {
      if (mine !== version) return;
      pending = false;
      onChange({ status: "failed", text });
      return;
    }
    if (mine !== version) return;
    pending = false;
    timer = setTimeout(reset, holdMs);
    onChange({ status: "copied", text });
  }

  function destroy() {
    destroyed = true;
    reset();
  }
  return { copy, reset, destroy };
}
