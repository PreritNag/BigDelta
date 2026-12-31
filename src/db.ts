import { createClient } from "@libsql/client";
import { drizzle } from "drizzle-orm/libsql";
import { sql, type SQL } from "drizzle-orm";
import { mkdirSync, readFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
export { sql };
export const path = resolve(process.env.DATABASE_PATH || "data/biddelta.db");
export const files = dirname(path) + "/files";
mkdirSync(files, { recursive: true });
const client = createClient({ url: "file:" + path.replaceAll("\\", "/") });
export const db = drizzle(client);
export const ready = client.executeMultiple(
  readFileSync("migrations/001.sql", "utf8") +
    "\n" +
    readFileSync("migrations/002.sql", "utf8") +
    "\n" +
    readFileSync("migrations/003.sql", "utf8"),
);
export async function rows<T>(q: SQL) {
  await ready;
  return db.all<T>(q);
}
export async function one<T>(q: SQL) {
  const [row] = await rows<T>(q);
  if (!row) throw new Problem("Record not found", 404);
  return row;
}
export async function write(q: SQL) {
  await ready;
  return db.run(q);
}
export class Problem extends Error {
  status: number;
  constructor(message: string, status = 400) {
    super(message);
    this.status = status;
  }
}
export function check(
  test: unknown,
  message: string,
  status = 409,
): asserts test {
  if (!test) throw new Problem(message, status);
}
export const uid = () => crypto.randomUUID();
export const json = JSON.stringify;
