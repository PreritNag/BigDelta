import { createHash } from "node:crypto";
import { readFileSync, writeFileSync, existsSync } from "node:fs";
import { lookup } from "node:dns/promises";
import { get } from "node:https";
import { check, Problem, uid, rows, write, files, json, sql } from "./db";
import { golden, type DocumentData, type Source, type Project } from "./model";
export const packet = [
  "https://www.mea.gov.in/Portal/Tender/5744_1/1_gem_published_tender_final-1.pdf",
  "https://www.mea.gov.in/Portal/Tender/5751_1/2_minutes_of_pre_bd_meeting_and_corrigendum-1.pdf",
  "https://www.mea.gov.in/Portal/Tender/5786_1/1_Corrigendum_2-1.pdf",
  "https://www.mea.gov.in/Portal/Tender/5751_1/1_GeM-Corrigendum-1.pdf",
  "https://www.mea.gov.in/Portal/Tender/5803_2/2_2_GeM_Bid_Corrigendum-1-1.pdf",
];
export const limit = 25 * 1024 * 1024;
export function official(s: string) {
  try {
    const u = new URL(s);
    return (
      u.protocol === "https:" &&
      !u.port &&
      !u.username &&
      !u.password &&
      !u.search &&
      !u.hash &&
      /^[a-z0-9.-]+\.(gov|nic)\.in$/.test(u.hostname)
    );
  } catch {
    return false;
  }
}
export async function download(url: string, timeout: number) {
  check(
    official(url),
    "Use an official HTTPS gov.in or nic.in URL without query parameters.",
    400,
  );
  const { address } = await lookup(new URL(url).hostname, { family: 4 });
  check(
    !/^(0|10|127|169\.254|192\.(168|0|88)|172\.(1[6-9]|2\d|3[01])|100\.(6[4-9]|[7-9]\d|1[01]\d|12[0-7])|198\.(1[89]|51)|203\.0|22[4-9]|23\d|24\d|25\d)\./.test(
      address,
    ),
    "Private or reserved address blocked",
  );
  return new Promise<Buffer>((resolve, reject) => {
    const req = get(
      url,
      {
        agent: false,
        family: 4,
        lookup: (_host, _opts, done) => done(null, address, 4),
        signal: AbortSignal.timeout(Math.max(1, Math.min(timeout, 15000))),
      },
      (res) => {
        if (
          res.statusCode !== 200 ||
          Number(res.headers["content-length"]) > limit
        ) {
          res.destroy();
          return reject(
            new Problem("Source refused or redirected the download"),
          );
        }
        const parts: Buffer[] = [];
        let bytes = 0;
        res.on("data", (b) => {
          bytes += b.length;
          if (bytes > limit) res.destroy(new Problem("PDF exceeds limit"));
          else parts.push(b);
        });
        res.on("error", reject);
        res.on("end", () => resolve(Buffer.concat(parts)));
      },
    );
    req.on("error", reject);
  });
}
export async function extract(bytes: Buffer) {
  check(
    bytes.length <= limit && bytes.subarray(0, 5).toString() === "%PDF-",
    "Invalid PDF or larger than 25 MB",
    422,
  );
  const pdf = await import("pdfjs-dist/legacy/build/pdf.mjs");
  const task = pdf.getDocument({
    data: new Uint8Array(bytes),
    verbosity: 0,
    useSystemFonts: false,
    stopAtErrors: true,
  });
  try {
    const doc = await task.promise;
    check(doc.numPages <= 250, "Split documents over 250 pages", 422);
    const pages: string[] = [];
    let chars = 0;
    for (let i = 1; i <= doc.numPages; i++) {
      const page = await doc.getPage(i);
      const text = (await page.getTextContent()).items
        .map((t) => ("str" in t ? t.str : ""))
        .join(" ")
        .replace(/\s+/g, " ")
        .trim();
      chars += text.length;
      check(chars < 3000000, "PDF text exceeds processing limit", 422);
      pages.push(text);
      page.cleanup();
    }
    return pages;
  } catch {
    throw new Problem(
      "Cannot extract this PDF. Use an unlocked PDF up to 250 pages.",
      422,
    );
  } finally {
    await task.destroy();
  }
}
export function references(text: string) {
  return [
    ...new Set(
      [
        ...text.matchAll(
          /\b(?:corrigendum|amendment)\s*(?:no\.?)?\s*[-–:#]?\s*(\d{1,3})\b/gi,
        ),
      ].map((m) => Number(m[1])),
    ),
  ].filter(Boolean);
}
export const digest = (b: Buffer | string) =>
  createHash("sha256").update(b).digest("hex");
export async function savePdf(
  p: Project,
  bytes: Buffer,
  source: string,
  fixture = -1,
) {
  const hash = digest(bytes);
  const [existing] = await rows<Source & { pages: string }>(
    sql`select * from documents where project=${p.id} and hash=${hash}`,
  );
  if (existing)
    return { ...existing, pages: JSON.parse(existing.pages) as string[] };
  const pages = await extract(bytes),
    text = pages.join(" ");
  const ids = text.match(/GEM\/\d{4}\/[A-Z]\/\d+/gi) || [];
  const match =
    p.tender.length >= 4 &&
    new RegExp(
      "(?:^|[^A-Z0-9])" + p.tender.replaceAll(".", "\\.") + "(?:$|[^A-Z0-9])",
      "i",
    ).test(text) &&
    (!ids.length ||
      ids.every((v) => v.toUpperCase() === p.tender.toUpperCase()));
  const known = [
    "15d195d8f48ce4baa132a4d0546df9d1501f3f9b827258e11911c91cbacf34e5",
    "1f222824e5b5ceafff2b0da3b99b59303b850ea2e1f02f42294c06e83aee2479",
    "b9937686ceb882cb3d6b4d96cf8456db7ed10d65560f1205be2cd99fc4ca8b7a",
  ];
  if (fixture >= 0)
    check(
      known[fixture] === hash && p.tender === golden && match,
      "Fixture does not match tender",
    );
  const heading = text.slice(0, 350);
  const amendment = heading.match(
    /^(?:page \d+ )?(corrigendum|amendment)\s*(?:no\.?)?\s*[-–:#]?\s*(\d+)/i,
  );
  const version =
    ["Original tender", "Corrigendum 1", "Corrigendum 2", "GeM C3", "GeM C6"][
      fixture
    ] ??
    (amendment
      ? amendment[1] + " " + amendment[2]
      : heading.match(
          /pre-bid clarification|revised technical specification|revised financial requirement|attachment/i,
        )?.[0] || "Original tender");
  const issuer =
    fixture >= 0
      ? "Ministry of External Affairs"
      : text.match(/(?:Issuer|Issuing authority)\s*:\s*([^;|]{2,80})/i)?.[1] ||
        "";
  const published =
    text.match(/Dated[^0-9]{0,22}(\d\d[.-]\d\d[.-]\d{4})/i)?.[1] || "";
  const quality =
    text.trim().length < 35
      ? "Insufficient text"
      : pages.some((x) => x.length < 20)
        ? "Partial"
        : "Extracted";
  if (source === "Local upload" && process.env.REVIEWED_PDFS && match) {
    const mapping = JSON.parse(process.env.REVIEWED_PDFS);
    if (typeof mapping[hash] === "string" && official(mapping[hash]))
      source = mapping[hash];
  }
  const authority =
    fixture >= 0
      ? "Official fixture"
      : !official(source)
        ? "User upload"
        : match
          ? "Official"
          : "ID unconfirmed";
  const id = uid(),
    retrieved = Date.now();
  if (!existsSync(files + "/" + hash)) writeFileSync(files + "/" + hash, bytes);
  await write(
    sql`insert into documents values(${id},${p.id},${hash},${source},${version},${issuer},${published},${retrieved},${json(pages)},${quality},${authority})`,
  );
  return {
    id,
    project: p.id,
    hash,
    source,
    version,
    issuer,
    published,
    retrieved,
    pages,
    quality,
    authority,
  } satisfies DocumentData;
}
export function fixture(p: Project, n: number) {
  return savePdf(p, readFileSync("fixtures/" + n + ".pdf"), packet[n], n);
}
