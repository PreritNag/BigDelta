import { execFileSync } from "node:child_process";
import { strict as assert } from "node:assert";
import { createHash, randomUUID } from "node:crypto";
import { once } from "node:events";
import { createServer } from "node:net";

const socket = createServer().listen(0, "127.0.0.1");
await once(socket, "listening");
const port = socket.address().port;
await new Promise((resolve) => socket.close(resolve));
const password = randomUUID();
const env = {
  ...process.env,
  WORKSPACE_PASSWORD: password,
  BIDDELTA_PORT: String(port),
};
const project = "bidcheck-" + randomUUID().slice(0, 8);
const compose = (...args) =>
  execFileSync("docker", ["compose", "-p", project, ...args], {
    env,
    encoding: "utf8",
    stdio: ["ignore", "pipe", "inherit"],
    timeout: 600000,
  });
const base = "http://127.0.0.1:" + port + "/api/";
const headers = {
  connection: "close",
  authorization: "Basic " + Buffer.from("owner:" + password).toString("base64"),
  "x-biddelta": "1",
};
async function api(path, data) {
  const r = await fetch(base + path, {
    headers,
    signal: AbortSignal.timeout(30000),
    ...(data ? { method: "POST", body: JSON.stringify(data) } : {}),
  });
  assert.ok(r.ok, path + " " + r.status);
  return r;
}
const json = async (path, data) => (await api(path, data)).json();
try {
  compose("config", "--quiet");
  compose("up", "-d", "--build", "--wait", "--wait-timeout", "100");
  assert.equal(
    (await fetch(base + "health", { headers: { connection: "close" } })).status,
    401,
  );
  assert.equal((await json("health")).status, "ok");
  compose(
    "exec",
    "-T",
    "bid",
    "node",
    "-e",
    "if(require('fs').existsSync('/app/.env')||process.getuid()===0||process.env.PRODUCK_API_KEY)process.exit(1)",
  );
  const { id } = await json("projects", {
    demo: true,
    title: "Docker persistence",
  });
  const run = (await json("projects/" + id + "/investigate", {})).id;
  const events = await (await api("runs/" + run + "/events")).text();
  assert.match(events, /Investigation completed/);
  const w = await json("runs/" + run);
  assert.equal(w.live, false);
  assert.equal(w.summary.findings.length, 6);
  assert.equal(w.docs.length, 3);
  assert.equal(w.executions.length, 0);
  compose("stop", "bid");
  const status = JSON.parse(compose("ps", "-a", "--format", "json").trim());
  assert.equal(status.ExitCode, 0);
  compose("up", "-d", "--no-build", "--wait", "--wait-timeout", "100");
  const saved = await json("runs/" + run);
  assert.deepEqual(saved.summary, w.summary);
  for (const doc of saved.docs) {
    const pdf = await api("documents/" + doc.id);
    assert.equal(
      createHash("sha256")
        .update(Buffer.from(await pdf.arrayBuffer()))
        .digest("hex"),
      doc.hash,
    );
  }
  console.info(
    new Date().toISOString(),
    run,
    "authenticated health, SSE, clean stop, restart, report and three file hashes passed",
  );
} finally {
  // Isolated test project only. Never remove a workspace volume.
  compose("down");
  console.info("Retained test volume", project + "_workspace");
}
