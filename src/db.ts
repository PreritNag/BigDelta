import { createClient } from "@libsql/client";
import { drizzle } from "drizzle-orm/libsql";
import { sql, type SQL } from "drizzle-orm";
import { mkdirSync, readFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
export { sql };
export const path = resolve(process.env.DATABASE_PATH || "data/biddelta.db");
export const files = dirname(path) + "/files";
async function connect() {
  mkdirSync(files, { recursive: true });
  const client = createClient({ url: "file:" + path.replaceAll("\\", "/") });
  try {
    await client.executeMultiple(
      ["001", "002", "003"]
        .map((id) => readFileSync("migrations/" + id + ".sql", "utf8"))
        .join("\n"),
    );
    return drizzle(client);
  } catch (error) {
    client.close();
    throw error;
  }
}
// Next imports route modules in multiple build workers. Open SQLite only
// when serving data, and share the first migration across concurrent reads.
let connection: ReturnType<typeof connect> | undefined;
export function database() {
  return (connection ??= connect().catch((error) => {
    connection = undefined;
    throw error;
  }));
}
export async function rows<T>(q: SQL) {
  const db = await database();
  return db.all<T>(q);
}
export async function one<T>(q: SQL) {
  const [row] = await rows<T>(q);
  if (!row) throw new Problem("Record not found", 404);
  return row;
}
export async function write(q: SQL) {
  const db = await database();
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
