import assert from "node:assert/strict";
import { execFileSync, spawnSync } from "node:child_process";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test } from "node:test";

const script = join(import.meta.dirname, "../gallery/build/connected/git-activity.mjs");

test("activity counts use UTC committer days and exclude identity and message fields", (t) => {
  const cwd = mkdtempSync(join(tmpdir(), "calendar records "));
  t.after(() => rmSync(cwd, { recursive: true, force: true }));
  const env = { ...process.env, GIT_CONFIG_NOSYSTEM: "1", GIT_CONFIG_GLOBAL: "/dev/null" };
  execFileSync("git", ["init", "-q", "--template=", "."], { cwd, env });
  for (const time of [
    "2024-02-26T23:59:59Z",
    "2024-02-27T00:00:00Z",
    "2024-02-28T23:30:00-02:00",
    "2024-03-01T00:01:00+01:00",
    "2024-03-01T00:00:00Z",
  ]) {
    execFileSync("git", [
      "-c", "user.name=Example", "-c", "user.email=test@example.org", "commit",
      "--allow-empty", "-qm", "Private subject",
    ], { cwd, env: { ...env, GIT_COMMITTER_DATE: time, GIT_AUTHOR_DATE: "2024-01-01T00:00:00Z" } });
  }
  const output = execFileSync(process.execPath, [script, cwd, "3", "2024-02-29"], { encoding: "utf8", env });
  assert.deepEqual(JSON.parse(output), { start: "2024-02-27", unit: "Commits", counts: [1, 0, 2] });
});

test("invalid windows cannot produce plausible empty data", () => {
  for (const args of [["0"], ["1097"], ["30", "2025-02-29"]]) {
    const run = spawnSync(process.execPath, [script, ".", ...args], { encoding: "utf8" });
    assert.notEqual(run.status, 0);
    assert.equal(run.stdout, "");
  }
});
