import { createServer } from "node:net";
import { spawn } from "node:child_process";
import { chromium } from "playwright";
import { strict as assert } from "node:assert";
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { createHash } from "node:crypto";
mkdirSync("data", { recursive: true });
const listener = createServer();
await new Promise((resolve) => listener.listen(0, "127.0.0.1", resolve));
const port = String(listener.address().port);
await new Promise((resolve) => listener.close(resolve));
const server = spawn(
  process.execPath,
  ["node_modules/next/dist/bin/next", "start", "-H", "127.0.0.1", "-p", port],
  {
    windowsHide: true,
    env: {
      ...process.env,
      NODE_ENV: "production",
      REQUIRE_AUTH: "false",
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
page.setDefaultTimeout(20000);
const origin = "http://127.0.0.1:" + port;
const errors = [];
page.on("pageerror", (e) => errors.push(e.name));
page.on("console", (message) => {
  if (message.type() === "error")
    errors.push("Console: " + message.text().slice(0, 120));
});
page.on("response", (r) => {
  if (r.status() >= 400)
    errors.push("HTTP " + r.status() + " " + new URL(r.url()).pathname);
});
page.on("requestfailed", (req) => {
  if (req.failure()?.errorText !== "net::ERR_ABORTED")
    errors.push("Network " + new URL(req.url()).pathname);
});
const widths = [1440, 1280, 1024, 768, 390];
async function responsive(view) {
  for (const width of widths) {
    await page.setViewportSize({ width, height: width === 390 ? 844 : 960 });
    const excess = await page.evaluate(
      () => document.documentElement.scrollWidth - innerWidth,
    );
    assert.ok(excess <= 0, view + " overflows by " + excess + " at " + width);
    if (view === "review" || (view === "evidence" && width === 1440))
      await page.screenshot({
        path: "data/" + view + "-" + width + ".png",
        fullPage: view === "review",
      });
  }
  await page.setViewportSize({ width: 1440, height: 960 });
}
const click = (name) =>
  page.getByRole("button", { name, exact: true }).first().click();
const fill = (name, v) =>
  page.getByLabel(name, { exact: true }).first().fill(v);
try {
  assert.equal((await page.request.get(origin + "/api/health")).status(), 200);
  assert.equal(
    (
      await page.request.post(origin + "/api/projects", {
        data: { title: "Bad" },
      })
    ).status(),
    403,
  );
  assert.equal(
    (
      await page.request.post(origin + "/api/projects", {
        headers: { origin: "https://example.org", "x-biddelta": "1" },
        data: { title: "Foreign" },
      })
    ).status(),
    403,
  );
  for (const headers of [
    { origin: "invalid" },
    { origin: origin.replace("http:", "https:") },
    { origin, "sec-fetch-site": "same-site" },
  ]) {
    assert.equal(
      (
        await page.request.post(origin + "/api/projects", {
          headers: { ...headers, "x-biddelta": "1" },
          data: { title: "Refused" },
        })
      ).status(),
      403,
    );
  }
  const home = await page.goto(origin);
  const policy = home.headers()["content-security-policy"];
  assert.match(policy, /script-src [^;]*'nonce-/);
  assert.match(policy, /frame-ancestors 'none'/);
  assert.notEqual(
    (await page.request.get(origin)).headers()["content-security-policy"],
    policy,
  );
  assert.match(home.headers()["cache-control"], /no-store/);
  await click("New tender");
  await responsive("create");
  await fill("Project name", "Unseen procurement");
  await fill("Tender ID", "NEW-2026");
  await fill("Company name", "Blue Delta");
  await click("Create project");
  await page.getByRole("heading", { name: "Unseen procurement" }).waitFor();
  await click("Run investigation");
  await page
    .locator(".event summary")
    .filter({ hasText: "Investigation partial" })
    .waitFor();
  await page.getByText("Published Produck catalog").click();
  const catalog = page.locator(".provider-list");
  assert.equal(await catalog.getByRole("listitem").count(), 3);
  assert.match(await catalog.innerText(), /Account access is unverified/);
  for (const provider of ["Exa", "Tavily", "Firecrawl"]) {
    await catalog.getByText(provider, { exact: true }).waitFor();
  }
  await click("View bid review");
  await page
    .locator(".warning")
    .filter({ hasText: /No matching documents/ })
    .waitFor();
  console.log("Unseen tender returned partial without borrowing demo evidence");
  await click("New tender");
  await fill("Project name", "ICAR table review");
  await fill("Tender ID", "2026_DARE_937190_1");
  const source =
    process.env.VERIFY_ICAR_DOWNLOAD === "true"
      ? "data/icar-verified.pdf"
      : "fixtures/circot.pdf";
  await page.locator('input[type="file"]').setInputFiles(source);
  await click("Create project");
  await page.getByRole("heading", { name: "ICAR table review" }).waitFor();
  await click("Run investigation");
  await page
    .locator(".event summary")
    .filter({ hasText: "Investigation partial" })
    .waitFor();
  await click("View bid review");
  await click("Earnest money deposit");
  await page
    .getByRole("dialog")
    .getByText(/40,300/)
    .first()
    .waitFor();
  const citation = await page
    .getByRole("dialog")
    .locator('a[href^="/api/documents/"]')
    .first()
    .getAttribute("href");
  assert.match(citation, /#page=1$/);
  const bytes = await (await page.request.get(origin + citation)).body();
  assert.equal(
    createHash("sha256").update(bytes).digest("hex"),
    "321978146dd40c734c953d2516a8453a6a50dac5df7a12e3da580a3fa8bc61b3",
  );
  await page.keyboard.press("Escape");
  await page.getByRole("dialog").waitFor({ state: "hidden" });
  const icar = await page.evaluate(() => localStorage.getItem("bid"));
  const saved = await (
    await page.request.get(origin + "/api/projects/" + icar)
  ).json();
  assert.equal(saved.summary.findings.length, 9);
  for (const field of ["technical", "experience", "turnover"]) {
    const finding = saved.summary.findings.find((f) => f.field === field);
    assert.equal(finding.status, "Needs review");
    assert.equal(finding.history[0].page, 26);
  }
  assert.deepEqual(
    saved.summary.identity.map((h) => [h.field, h.page, h.value]),
    [
      ["identifier", 1, "2026_DARE_937190_1"],
      ["issuer", 2, "DIRECTOR, ICAR-CIRCOT, MATUNGA, MUMBAI"],
    ],
  );
  await page.reload();
  await page.getByRole("heading", { name: "ICAR table review" }).waitFor();
  const stored = await (
    await page.request.get(origin + "/api/runs/" + saved.selected.id)
  ).json();
  assert.deepEqual(stored.summary, saved.summary);
  assert.equal(stored.executions.length, 0);
  console.log(
    "ICAR",
    source,
    stored.selected.id,
    new Date(stored.selected.started).toISOString(),
    stored.selected.status,
  );
  writeFileSync("data/icar-run.json", JSON.stringify(stored, null, 2));
  const icarReport = await b.newPage();
  await icarReport.goto(
    origin + "/report?project=" + icar + "&run=" + saved.selected.id,
  );
  await icarReport.locator(".report").waitFor();
  assert.equal(
    await icarReport
      .locator('.report a[href^="https://circot.icar.gov.in/"]')
      .count(),
    11,
  );
  mkdirSync("output/pdf", { recursive: true });
  await icarReport.pdf({ path: "output/pdf/ICAR-review.pdf", format: "A4" });
  await icarReport.close();
  console.log("ICAR upload and cited EMD passed");
  const stream = page.waitForResponse((r) => r.url().endsWith("/events"));
  await click("Load historical demo");
  await page
    .getByRole("heading", { name: "Incident Management Solution" })
    .waitFor();
  const events = await stream;
  assert.match(events.headers()["cache-control"], /no-store/);
  const replay = await page.request.get(events.url(), {
    headers: { "last-event-id": "1" },
  });
  assert.equal(replay.status(), 200);
  const ids = [...(await replay.text()).matchAll(/^id: (\d+)/gm)].map((m) =>
    Number(m[1]),
  );
  assert.ok(
    ids.length > 0 &&
      ids.every((i) => i > 1) &&
      new Set(ids).size === ids.length,
  );
  assert.ok((await replay.text()).includes("event: finished"));
  await page
    .locator(".event summary")
    .filter({ hasText: "Investigation completed" })
    .waitFor();
  await page
    .locator(".event summary")
    .filter({ hasText: "Reference resolved" })
    .waitFor();
  await responsive("timeline");
  await click("View bid review");
  await page.getByText("Technical scope", { exact: true }).first().waitFor();
  await responsive("review");
  await click("Impact graph");
  await page.locator(".react-flow__node").first().waitFor();
  await page
    .getByLabel("Department", { exact: true })
    .selectOption("Engineering");
  await page.getByLabel("Severity", { exact: true }).selectOption("High");
  await page.getByLabel("Changed only").check();
  await page.getByTestId("rf__node-scope").waitFor();
  assert.equal(
    await page
      .locator(".react-flow__node")
      .filter({ hasText: "Finance" })
      .count(),
    0,
  );
  await page
    .locator(".react-flow__node")
    .filter({ hasText: "Technical scope" })
    .first()
    .click({ force: true });
  await page.getByRole("dialog").waitFor();
  await click("Close");
  await click("Table");
  await click("Technical scope");
  await responsive("evidence");
  await page
    .getByText(/Implementation of 12 additional/)
    .first()
    .waitFor();
  await fill("Decision rationale", "Matched the amended clause");
  await fill("Reviewer notes", "Check staffing");
  await click("Approve correction");
  await page
    .getByText(/Checklist updated/)
    .first()
    .waitFor();
  await page.reload();
  await click("Checklist");
  await page.getByText("Reopened").waitFor();
  await click("Export");
  const jsonDownload = page.waitForEvent("download");
  await page.getByText("Investigation JSON").click();
  const exported = JSON.parse(
    readFileSync(await (await jsonDownload).path(), "utf8"),
  );
  assert.equal(exported.summary.findings.length, 6);
  assert.equal(exported.executions.length, 0);
  assert.equal(exported.docs.length, 3);
  const download = page.waitForEvent("download");
  await page.getByText("Checklist CSV").click();
  const csv = readFileSync(await (await download).path(), "utf8");
  assert.ok(
    csv.includes("Reopened") && csv.includes("12 additional use cases"),
  );
  const url = await page
    .getByText("Print report", { exact: true })
    .getAttribute("href");
  const report = await b.newPage();
  const response = await report.goto(origin + url);
  assert.match(response.headers()["cache-control"], /no-store/);
  assert.match(response.headers()["content-security-policy"], /'nonce-/);
  await report.getByRole("heading", { name: "Executive summary" }).waitFor();
  assert.match(
    await report.locator(".report").innerText(),
    /Matched the amended clause/,
  );
  await report.pdf({ path: "data/rehearsal.pdf", format: "A4" });
  await report.close();
  await click("Close");
  await click("Integrations");
  await page.getByText(/No Produck requests recorded/).waitFor();
  await responsive("integrations");
  await click("Documents");
  await responsive("documents");
  await click("Checklist");
  await responsive("checklist");
  await page.locator(".nav").filter({ hasText: "Bid review" }).click();
  await page.setViewportSize({ width: 390, height: 844 });
  await page.screenshot({ path: "data/mobile.png", fullPage: true });
  assert.ok(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= innerWidth,
    ),
  );
  await click("Navigation");
  await click("Activity");
  await page.getByText(/Check staffing/).waitFor();
  await responsive("activity");
  await page.getByRole("button", { name: /ICAR table review/ }).click();
  await page.getByRole("heading", { name: "ICAR table review" }).waitFor();
  await page.getByRole("button", { name: "Earnest money deposit" }).waitFor();
  console.log("Layout widths", widths, new Date().toISOString());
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
