import { get, put } from "@vercel/blob";
import { createHash } from "node:crypto";
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { check, files } from "./db";

export const fileLimit =
  process.env.VERCEL === "1" ? 4 * 1024 * 1024 : 25 * 1024 * 1024;
const remoteStorage = () =>
  Boolean(process.env.TURSO_DATABASE_URL || process.env.VERCEL === "1");

function name(hash: string) {
  check(/^[a-f0-9]{64}$/.test(hash), "Invalid evidence record");
  return "evidence/" + hash + ".pdf";
}

export async function storeEvidence(hash: string, bytes: Buffer) {
  const pathname = name(hash);
  check(
    bytes.length <= fileLimit &&
      createHash("sha256").update(bytes).digest("hex") === hash,
    "Invalid evidence bytes",
  );
  if (remoteStorage()) {
    await put(pathname, bytes, {
      access: "private",
      addRandomSuffix: false,
      allowOverwrite: true,
      contentType: "application/pdf",
    });
  } else if (!existsSync(files + "/" + hash)) {
    writeFileSync(files + "/" + hash, bytes);
  }
}

export async function readEvidence(hash: string) {
  const pathname = name(hash);
  if (!remoteStorage()) return readFileSync(files + "/" + hash);
  const result = await get(pathname, { access: "private", useCache: false });
  check(
    result?.statusCode === 200 && result.blob.size <= fileLimit,
    "Evidence file missing or exceeds the size limit",
    404,
  );
  const reader = result.stream.getReader();
  const chunks: Uint8Array[] = [];
  let length = 0;
  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      length += value.byteLength;
      check(length <= fileLimit, "Evidence exceeds the size limit");
      chunks.push(value);
    }
  } finally {
    await reader.cancel().catch(() => {});
  }
  return Buffer.concat(chunks);
}
