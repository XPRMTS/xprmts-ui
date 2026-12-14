import assert from "node:assert/strict";
import { test } from "node:test";
import { createCopyAction, type CopyState } from "./copy-action.ts";

test("a write belongs to the selection at the press, even across reset and unmount", async () => {
  const events: CopyState[] = [];
  const requests: string[] = [];
  const replies: (() => void)[] = [];
  const action = createCopyAction({
    onChange: (state) => events.push(state),
    write: (text) => new Promise((resolve) => { requests.push(text); replies.push(resolve); }),
  });
  const first = action.copy("paper");
  await action.copy("paper");
  action.reset();
  const second = action.copy("framed");
  assert.deepEqual(requests, ["paper", "framed"]);
  replies[0]!();
  await first;
  assert.deepEqual(events.at(-1), { status: "pending", text: "framed" });
  action.destroy();
  replies[1]!();
  await second;
  assert.deepEqual(events.map((s) => s.status), ["pending", "idle", "pending"]);
});

test("manual copy persists on refusal. A successful retry returns to idle", async (t) => {
  t.mock.timers.enable({ apis: ["setTimeout"] });
  const events: CopyState[] = [];
  let allowed = false;
  const action = createCopyAction({
    onChange: (state) => events.push(state),
    write: async () => { if (!allowed) throw Error("blocked"); },
    holdMs: 500,
  });
  await action.copy("room");
  t.mock.timers.tick(9000);
  assert.deepEqual(events.at(-1), { status: "failed", text: "room" });
  allowed = true;
  await action.copy("room");
  assert.equal(events.at(-1)?.status, "copied");
  t.mock.timers.tick(500);
  assert.equal(events.at(-1)?.status, "idle");
});
