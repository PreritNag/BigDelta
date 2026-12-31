import { check, write, sql, database } from "./db";
const paths = {
  queued: ["planning"],
  planning: ["discovering", "retrieving"],
  discovering: ["retrieving", "replanning", "extracting"],
  retrieving: ["discovering", "replanning", "extracting"],
  replanning: ["retrieving", "discovering"],
  extracting: ["verifying"],
  verifying: ["comparing"],
  comparing: ["awaiting review", "completed", "partial"],
  "awaiting review": ["completed", "partial"],
  completed: [],
  partial: [],
  cancelled: [],
  failed: ["queued"],
} as const;
export type Stage = keyof typeof paths;
export const controllers = new Map<string, AbortController>();
export async function advance(run: string, stage: Stage) {
  const parents = Object.entries(paths)
    .filter(([, targets]) => (targets as readonly string[]).includes(stage))
    .map(([name]) => name);
  const r = await write(
    sql`insert into phases(run,stage,at) select ${run},${stage},${Date.now()} where exists(select 1 from agent_runs where id=${run} and status='running') and (select stage from phases where run=${run} order by id desc limit 1) in (select value from json_each(${JSON.stringify(parents)}))`,
  );
  check(r.rowsAffected, "Run cancelled or invalid investigation stage");
}
export async function cancel(run: string) {
  const db = await database();
  await db.transaction(async (tx) => {
    const r = await tx.run(
      sql`update agent_runs set status='cancelled',updated=${Date.now()} where id=${run} and status='running'`,
    );
    check(r.rowsAffected, "Run already closed");
    await tx.run(
      sql`insert into execution_steps(run,at,title,detail) values(${run},${Date.now()},'Investigation cancelled','Retained checkpoint and any reservations')`,
    );
  });
  controllers.get(run)?.abort();
}
