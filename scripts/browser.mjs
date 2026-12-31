import {createServer} from 'node:net'
import { spawn } from "node:child_process";
import { chromium } from "playwright";
import { strict as assert } from "node:assert";
import { mkdirSync, readFileSync } from "node:fs";
mkdirSync("data", { recursive: true });
const listener=createServer()
await new Promise(resolve=>listener.listen(0,'127.0.0.1',resolve))
const port=String(listener.address().port)
await new Promise(resolve=>listener.close(resolve))
const server = spawn(
  process.execPath,
  ["node_modules/next/dist/bin/next", "start", "-H", "127.0.0.1", "-p", port],
  {
    windowsHide: true,
    env: {
      ...process.env,
      NODE_ENV: "production",
      WORKSPACE_PASSWORD: "",
      PRODUCK_LIVE_MODE: "false",
      LLM_LIVE: "false",
      DATABASE_PATH: "data/browser-" + crypto.randomUUID() + ".db",
    },
  },
);
server.stderr.pipe(process.stderr);
process.on("exit", () => server.kill());
await new Promise((ok, fail) => {
  const timer = setTimeout(() => fail(Error("Server did not start")), 20000);
  server.once("exit", () =>
    fail(Error("Test server exited. Run npm run build first.")),
  );
  server.stdout.on("data", (data) => {
    if (data.toString().includes("Ready")) {
      clearTimeout(timer);
      ok();
    }
  });
});
const b = await chromium.launch({
  channel: process.env.CHROME_CHANNEL || "chrome",
  headless: true,
});
const page = await b.newPage({ viewport: { width: 1440, height: 960 } });
page.setDefaultTimeout(9000);
const origin = "http://127.0.0.1:"+port;
const errors = [];
page.on("pageerror", (e) => errors.push(e.name));
page.on("response", (r) => {
  if (r.status() >= 400)
    console.log("HTTP", r.status(), new URL(r.url()).pathname);
});
const click = (name) =>
  page.getByRole("button", { name, exact: true }).first().click();
const fill = (name, v) =>
  page.getByLabel(name, { exact: true }).first().fill(v);
try {
  await page.goto(origin);
  await click("New tender");
  await fill("Project name", "Unseen procurement");
  await fill("Tender ID", "NEW-2026");
  await fill("Company name", "Blue Delta");
  await click("Create project");
  await page.getByRole("heading", { name: "Unseen procurement" }).waitFor();
  await click("Run investigation");
  await page.getByText("Investigation partial").waitFor();
  await page.getByText("Published Produck catalog").click();
  const catalog = page.locator(".provider-list");
  assert.equal(await catalog.getByRole("listitem").count(), 3);
  assert.match(await catalog.innerText(), /Account access is unverified/);
  for (const provider of ["Exa","Tavily","Firecrawl"]) {
    await catalog.getByText(provider,{exact:true}).waitFor();
  }
  await click("View bid review");
  await page.getByText(/No matching documents/).waitFor();
  console.log("Unseen tender returned partial without borrowing demo evidence");
  const res = await page.request.post(origin + "/api/projects", {
    headers: { "x-biddelta": "1" },
    data: { demo: true, title: "Historical fixture" },
  });
  assert.equal(res.status(), 201);
  const { id } = await res.json();
  await page.evaluate((id) => localStorage.setItem("bid", id), id);
  await page.reload();
  await page
    .getByRole("heading", { name: "Incident Management Solution" })
    .waitFor();
  const stream = page.waitForResponse((r) => r.url().endsWith("/events"));
  await click("Run investigation");
  const events = await stream;
  const replay = await page.request.get(events.url(), {
    headers: { "last-event-id": "1" },
  });
  assert.equal(replay.status(), 200);
  const ids=[...(await replay.text()).matchAll(/^id: (\d+)/gm)].map(m=>Number(m[1]))
  assert.ok(ids.length>0&&ids.every(i=>i>1)&&new Set(ids).size===ids.length)
  assert.ok((await replay.text()).includes("event: finished"));
  await page.getByText("Investigation completed").waitFor();
  await page.getByText("Reference resolved").waitFor();
  await click("View bid review");
  await page.getByText("Technical scope", { exact: true }).first().waitFor();
  await page.screenshot({ path: "data/dashboard.png", fullPage: true });
  await click("Impact graph");
  await page.locator(".react-flow__node").first().waitFor();
  await page
    .locator(".react-flow__node")
    .filter({ hasText: "Technical scope" })
    .first()
    .click({ force: true });
  await page.getByRole("dialog").waitFor();
  await click("Close");
  await click("Table");
  await click("Technical scope");
  await page
    .getByText(/Implementation of 12 additional/)
    .first()
    .waitFor();
  await click("Approve correction");
  await page
    .getByText(/Checklist updated/)
    .first()
    .waitFor();
  await page.reload();
  await click("Checklist");
  await page.getByText("Reopened").waitFor();
  await click("Export");
  const download = page.waitForEvent("download");
  await page.getByText("Checklist CSV").click();
  const csv = readFileSync(await (await download).path(), "utf8");
  assert.ok(
    csv.includes("Reopened") && csv.includes("12 additional use cases"),
  );
  await click("Close");
  await page.locator(".nav").filter({ hasText: "Bid review" }).click();
  await page.setViewportSize({ width: 390, height: 844 });
  await page.screenshot({ path: "data/mobile.png", fullPage: true });
  assert.ok(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= innerWidth,
    ),
  );
  assert.deepEqual(errors, []);
  console.log(
    "SSE, amendment recovery, graph, evidence, approval, reload, task, CSV and mobile width passed",
  );
} catch (e) {
  await page.screenshot({ path: "data/error.png" });
  console.log(errors);
  throw e;
} finally {
  server.kill();
  await b.close();
}
