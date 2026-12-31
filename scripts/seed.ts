import { create, listing, workspace } from "../src/store";
import { start, investigate } from "../src/agent";
const id =
  (await listing()).find((p) => p.demo)?.id ||
  (await create({ title: "Historical fixture", demo: true }));
if ((await workspace(id)).selected?.status !== "completed")
  await investigate(await start(id));
const w = await workspace(id);
console.log(
  w.selected?.status,
  w.summary?.findings.map((f) => [f.field, f.kind]),
  w.events.map((e) => e.title),
);
if (w.selected?.status !== "completed") process.exitCode = 1;
