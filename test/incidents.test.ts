import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test } from "node:test";

test("Incident import counts unique UTC minutes on reported days and omits private notes", t => {
  const dir = mkdtempSync(join(tmpdir(), "incidents "));
  t.after(() => rmSync(dir, { recursive: true, force: true }));
  const file = join(dir, "log.json");
  const run = (incidents: unknown[]) => {
    const reported = ["2024-02-28", "2024-02-29", "2024-03-02"];
    const services = [{name:"Player", reported, incidents}];
    writeFileSync(file, JSON.stringify({start:"2024-02-28", days:4, services}));
    return spawnSync(process.execPath, [join(import.meta.dirname,"../gallery/build/connected/incidents.mjs"), file], {encoding:"utf8"});
  };
  const result = run([
    {from:"2024-02-28T23:59Z", to:"2024-02-29T00:10Z", note:"Private cause"},
    {from:"2024-02-29T00:05Z", to:"2024-02-29T00:12Z"},
    {from:"2024-02-27T00:00Z", to:"2024-02-28T00:04Z"},
    {from:"2024-03-01T01:00Z", to:"2024-03-01T05:30Z"},
    {from:"2024-02-20T01:00Z", to:"2024-02-21T05:30Z"},
  ]);
  assert.equal(result.status,0,result.stderr);
  assert.deepEqual(JSON.parse(result.stdout),{start:"2024-02-28",services:[{name:"Player",minutes:[5,12,null,0]}]});
  for(const from of ["2024-02-30T00:00Z","2024-02-28T10:00Z","2024-02-28T11:00Z","2024-02-28T09:00"])
    assert.notEqual(run([{from,to:"2024-02-28T10:00Z"}]).status,0);
});
