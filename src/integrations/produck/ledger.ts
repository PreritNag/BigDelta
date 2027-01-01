import { check, one, sql, write } from "../../db";
export const maximum = () => Number(process.env.PRODUCK_MAX_CHARGE);
const balance = () => Number(process.env.PRODUCK_CONFIRMED_BALANCE);
export const budget = () => Number(process.env.PRODUCK_RUN_BUDGET || 250);
export type Entry = {
  run: string;
  fingerprint: string;
  service: string;
  operation: string;
  transport: string;
  request: string;
  estimate?: number;
};
export async function reconcile(value: number) {
  check(
    Number.isSafeInteger(value) && value >= 0 && value <= 500,
    "Invalid confirmed balance",
  );
  const r = await write(
    sql`insert into reconciliation(balance,at,cutoff,legacy) select ${value},${Date.now()},coalesce((select max(id) from provider_executions),0),coalesce((select max(rowid) from spend),0) where not exists(select 1 from agent_runs where status='running') and not exists(select 1 from provider_executions where status='reserved' and started>${Date.now() - 300000})`,
  );
  check(r.rowsAffected, "Wait for all operations to settle");
}
export async function reserve(e: Entry, cached = false) {
  const n = cached ? 0 : maximum(),
    total = balance(),
    ceiling = budget(),
    now = Date.now();
  check(
    cached ||
      (process.env.PRODUCK_LIVE_MODE === "true" &&
        Number.isSafeInteger(total) &&
        total <= 500 &&
        Number.isSafeInteger(n) &&
        n > 0 &&
        Number.isSafeInteger(ceiling) &&
        ceiling > 0 &&
        ceiling <= 250),
    "Credit ceiling unconfirmed",
  );
  const result =
    await write(sql`insert or ignore into provider_executions(run,fingerprint,service,transport,operation,request,started,reserved,estimate,status)
 select ${e.run},${e.fingerprint},${e.service},${e.transport},${e.operation},${e.request},${now},${n},${e.estimate ?? null},${cached ? "cached" : "reserved"}
 where ${n}=0 or (
 not exists(select 1 from agent_runs where id=${e.run} and status!='running') and
 (select count(*) from provider_executions where run=${e.run} and reserved>0)<${Math.min(15, Number(process.env.MAX_EXTERNAL_CALLS || 15))}
 and (select count(*) from provider_executions where service=${e.service} and status='failed' and started>${now - 60000})<2
 and (select coalesce(sum(reserved),0) from provider_executions where run=${e.run})+${n}<=${ceiling}
 and (select coalesce(sum(amount),0) from spend where rowid>coalesce((select legacy from reconciliation order by id desc limit 1),0))+
 (select coalesce(sum(max(reserved,coalesce(reported,0))),0) from provider_executions where id>coalesce((select cutoff from reconciliation order by id desc limit 1),0))+${n}
 <=min(${total || 0},coalesce((select balance from reconciliation order by id desc limit 1),500))-250)`);
  check(
    result.rowsAffected === 1,
    "Request stopped by the 250-credit reserve, run limit, repeated failures or duplicate guard. Check Integrations before retrying.",
  );
  return Number(result.lastInsertRowid);
}
export async function settle(
  id: number,
  start: number,
  ok: boolean,
  remote?: string,
  reported?: number,
) {
  check(
    reported === undefined || (Number.isFinite(reported) && reported >= 0),
    "Invalid reported amount",
  );
  await write(
    sql`update provider_executions set status=${ok ? "success" : "failed"},ms=${Date.now() - start},remote=${remote ?? null},reported=${reported ?? null} where id=${id} and status='reserved'`,
  );
}
export function reliability(service: string) {
  return one<{ fails: number; useful: number }>(
    sql`select count(case when status='failed' then 1 end) fails,count(case when sources>0 then 1 end) useful from (select * from provider_executions where service=${service} and status!='cached' order by id desc limit 10)`,
  );
}
