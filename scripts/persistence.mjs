import { spawn } from "node:child_process";
import { strict as assert } from "node:assert";
import { once } from "node:events";
import { writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { createServer } from "node:net";
const listener = createServer().listen(0, "127.0.0.1");
await once(listener, "listening");
const port = String(listener.address().port);
await new Promise((resolve) => listener.close(resolve));
const password = crypto.randomUUID(),
  path = "data/restart-" + crypto.randomUUID() + "/workspace.db";
const base = "http://127.0.0.1:" + port + "/api/";
const headers = {
  authorization: "Basic " + Buffer.from("owner:" + password).toString("base64"),
  "x-biddelta": "1",
};
const request = async (url, data) => {
  const r = await fetch(base + url, {
    headers,
    ...(data ? { method: "POST", body: JSON.stringify(data) } : {}),
  });
  assert.ok(r.ok, url + " status " + r.status);
  return r;
};
let project, doc;
for (let i = 0; i < 2; i++) {
  const proc = spawn(
    process.execPath,
    ["node_modules/next/dist/bin/next", "start", "-H", "127.0.0.1", "-p", port],
    {
      windowsHide: true,
      env: {
        ...process.env,
        DATABASE_PATH: path,
        WORKSPACE_PASSWORD: password,
        REQUIRE_AUTH: "true",
        PRODUCK_LIVE_MODE: "false",
        LLM_LIVE: "false",
      },
    },
  );
  proc.stderr.pipe(process.stderr);
  try {
    await new Promise((resolve, reject) => {
      const t = setTimeout(() => reject(Error("Start timeout")), 30000);
      proc.stdout.on("data", (x) => {
        if (x.toString().includes("Ready")) {
          clearTimeout(t);
          resolve();
        }
      });
    });
    assert.equal((await fetch(base + "health")).status, 401);
    assert.deepEqual(await (await request("health")).json(), { status: "ok" });
    if (i === 0) {
      project = (
        await (
          await request("projects", { demo: true, title: "Restart" })
        ).json()
      ).id;
      const run = (
        await (await request("projects/" + project + "/investigate", {})).json()
      ).id;
      const events = await (await request("runs/" + run + "/events")).text();
      assert.match(events, /Investigation completed/);
      const w = await (await request("projects/" + project)).json();
      doc = w.docs[0].id;
    } else {
      const w = await (await request("projects/" + project)).json();
      assert.equal(w.summary.findings.length, 6);
      assert.equal(w.docs.length, 3);
      assert.equal((await fetch(base + "documents/" + doc)).status, 401);
      const evidence = await request("documents/" + doc);
      assert.equal(evidence.headers.get("content-security-policy"), "sandbox");
      assert.match(evidence.headers.get("cache-control"), /no-store/);
      const pdf = Buffer.from(await evidence.arrayBuffer());
      assert.equal(pdf.toString("ascii", 0, 5), "%PDF-");
      const hash = w.docs.find((d) => d.id === doc).hash;
      assert.match(hash, /^[a-f0-9]{64}$/);
      const file = join(dirname(path), "files", hash);
      try {
        writeFileSync(file, "changed test file");
        assert.equal(
          (await fetch(base + "documents/" + doc, { headers })).status,
          409,
        );
      } finally {
        writeFileSync(file, pdf);
      }
      console.info(
        "Authenticated health, private PDF and SQLite history survived server restart.",
      );
    }
  } finally {
    const closed = once(proc, "exit");
    proc.kill();
    await closed;
  }
}
