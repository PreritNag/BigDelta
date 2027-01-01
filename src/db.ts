import { createClient } from "@libsql/client";
import { drizzle } from "drizzle-orm/libsql";
import { sql, type SQL } from "drizzle-orm";
import { mkdirSync, readFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
export { sql };
export const path = resolve(process.env.DATABASE_PATH || "data/biddelta.db");
export const files = dirname(path) + "/files";
async function connect() {
  const remote = process.env.TURSO_DATABASE_URL?.trim();
  if (process.env.VERCEL === "1" || remote) {
    check(
      remote &&
        /^(libsql|https):\/\//.test(remote) &&
        process.env.TURSO_AUTH_TOKEN,
      "Configure Turso database credentials",
      503,
    );
    check(
      process.env.BLOB_READ_WRITE_TOKEN ||
        (process.env.BLOB_STORE_ID && process.env.VERCEL_OIDC_TOKEN),
      "Configure private Blob storage",
      503,
    );
  } else {
    mkdirSync(files, { recursive: true });
  }
  const client = createClient(
    remote
      ? { url: remote, authToken: process.env.TURSO_AUTH_TOKEN }
      : { url: "file:" + path.replaceAll("\\", "/") },
  );
  try {
    await client.executeMultiple(
      ["001", "002", "003"]
        .map((id) => {
          const migration = readFileSync("migrations/" + id + ".sql", "utf8");
          return remote
            ? migration.replace(
                /^PRAGMA (?:busy_timeout|journal_mode)=.*;\r?\n/gm,
                "",
              )
            : migration;
        })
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
