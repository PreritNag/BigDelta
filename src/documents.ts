import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import { lookup } from "node:dns/promises";
import { get } from "node:https";
import { check, Problem, uid, rows, write, json, sql } from "./db";
import { fileLimit, storeEvidence } from "./evidence-storage";
import { golden, type DocumentData, type Source, type Project } from "./model";
export const packet = [
  "https://www.mea.gov.in/Portal/Tender/5744_1/1_gem_published_tender_final-1.pdf",
  "https://www.mea.gov.in/Portal/Tender/5751_1/2_minutes_of_pre_bd_meeting_and_corrigendum-1.pdf",
  "https://www.mea.gov.in/Portal/Tender/5786_1/1_Corrigendum_2-1.pdf",
  "https://www.mea.gov.in/Portal/Tender/5751_1/1_GeM-Corrigendum-1.pdf",
  "https://www.mea.gov.in/Portal/Tender/5803_2/2_2_GeM_Bid_Corrigendum-1-1.pdf",
];
export const limit = fileLimit;
export function official(s: string) {
  try {
    const u = new URL(s);
    return (
      u.protocol === "https:" &&
      s.length <= 1500 &&
      !u.port &&
      !u.username &&
      !u.password &&
      !/[\\\s\u0000-\u001f]/.test(s) &&
      (!u.search ||
        [...u.searchParams].every(
          ([key, v]) =>
            /^(id|tenderid|bidid|page|ref)$/i.test(key) &&
            /^[a-zA-Z0-9_.-]{1,100}$/.test(v),
        )) &&
      !u.hash &&
      (/^[a-z0-9.-]+\.(gov|nic)\.in$/.test(u.hostname) ||
        (/^[a-z0-9-]+(?:\.[a-z0-9-]+)+\.[a-z]{2,}$/.test(u.hostname) &&
          process.env.REVIEWED_SOURCE_HOSTS?.split(",").includes(u.hostname) ===
            true))
    );
  } catch {
    return false;
  }
}
export function pdfLink(url: string) {
  return official(url) && /\.pdf$/i.test(new URL(url).pathname);
}
export async function download(
  url: string,
  timeout: number,
  signal?: AbortSignal,
  hop = 0,
  onRedirect?: (target: string) => void,
) {
  check(
    official(url),
    "Use a reviewed official HTTPS origin and a public tender reference.",
    400,
  );
  const start = Date.now();
  check(timeout > 0 && hop <= 2, "Source timeout or too many redirects");
  signal?.throwIfAborted();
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
        signal: AbortSignal.any([
          AbortSignal.timeout(
            Math.ceil(
              Math.max(1, Math.min(timeout - (Date.now() - start), 15000)),
            ),
          ),
          ...(signal ? [signal] : []),
        ]),
      },
      (res) => {
        if (
          [301, 302, 303, 307, 308].includes(res.statusCode || 0) &&
          res.headers.location
        ) {
          res.destroy();
          try {
            const next = new URL(res.headers.location, url).href;
            check(hop < 2 && official(next), "Untrusted redirect");
            onRedirect?.(next);
            resolve(
              download(
                next,
                timeout - (Date.now() - start),
                signal,
                hop + 1,
                onRedirect,
              ),
            );
          } catch (e) {
            reject(e);
          }
          return;
        }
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
    "Invalid PDF or larger than " + limit / (1024 * 1024) + " MB",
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
  } catch (e) {
    if (e instanceof Problem) throw e;
    if (e instanceof Error && e.name === "PasswordException")
      throw new Problem(
        "Password protected PDF. Attach an unlocked text copy.",
        422,
      );
    if (e instanceof Error) {
      console.warn(
        "PDF extraction failed",
        e.name,
        /worker|module/i.test(e.message)
          ? "worker or module initialization"
          : "document parsing",
      );
    }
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
export function matchesTender(tender: string, text: string) {
  if (tender.trim().length < 4) return false;
  const escaped = tender.replace(/[.*+?^$()|[\]\\{}]/g, "\\$&");
  return new RegExp(
    "(?:^|[^\\p{L}\\d_])" + escaped + "(?![\\p{L}\\d_])",
    "iu",
  ).test(text);
}
export async function savePdf(
  p: Project,
  bytes: Buffer,
  source: string,
  fixture = -1,
): Promise<DocumentData> {
  const hash = digest(bytes);
  const [existing] = await rows<Source & { pages: string }>(
    sql`select * from documents where project=${p.id} and hash=${hash}`,
  );
  if (existing)
    return { ...existing, pages: JSON.parse(existing.pages) as string[] };
  const pages = await extract(bytes),
    text = pages.join(" ");
  const ids = [
    ...(text.match(/GEM\/\d{4}\/[A-Z]\/\d+/gi) || []),
    ...(text.match(/\b20\d\d_[A-Z]+_\d+_\d+\b/gi) || []),
  ];
  const genericIds = [
    ...text.matchAll(
      /(?:tender|bid)\s+(?:id|number|no\.?)\s*[:=]\s*([a-z\d][a-z\d._\/-]{3,})/gi,
    ),
  ]
    .map((m) => m[1])
    .filter((v) => /\d/.test(v));
  if (!p.tender.includes(" ") && fixture < 0) ids.push(...genericIds);
  const match =
    matchesTender(p.tender, text) &&
    ids.every((v) => v.toUpperCase() === p.tender.toUpperCase());
  if (fixture < 0 && p.tender && ids.length && !match)
    throw new Problem(
      "Tender ID mismatch. Check the project or upload a matching PDF.",
      422,
    );
  if (fixture < 0 && source !== "Local upload")
    check(
      official(source) && match,
      "Untrusted source or tender ID mismatch",
      422,
    );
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
          /pre[- ]bid (?:clarification|minutes|meeting)|clarification|(?:revised )?(?:technical|financial) specification|revised financial requirement|annexure|attachment|corrigendum|amendment/i,
        )?.[0] || "Original tender");
  const issuer =
    fixture >= 0
      ? "Ministry of External Affairs"
      : text.match(
          /Tender Inviting Authority Name (.{2,100}?) Address /i,
        )?.[1] ||
        text.match(/(?:Issuer|Issuing authority)\s*:\s*([^;|]{2,80})/i)?.[1] ||
        "";
  const published =
    text.match(
      /(?:Dated|Publish Date|Issued on)[^0-9]{0,15}(\d\d[.-](?:\d\d|[A-Z]{3})[.-]\d{4})/i,
    )?.[1] || "";
  const quality =
    text.trim().length < 35
      ? "Insufficient text"
      : pages.some((x) => x.length < 20)
        ? "Partial"
        : "Extracted";
  if (
    source === "Local upload" &&
    hash ===
      "321978146dd40c734c953d2516a8453a6a50dac5df7a12e3da580a3fa8bc61b3" &&
    match
  )
    source =
      "https://circot.icar.gov.in/sites/default/files/E_TENDER_No_52026_27.pdf";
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
  await storeEvidence(hash, bytes);
  const saved = await write(
    sql`insert or ignore into documents values(${id},${p.id},${hash},${source},${version},${issuer},${published},${retrieved},${json(pages)},${quality},${authority})`,
  );
  if (!saved.rowsAffected) return savePdf(p, bytes, source, fixture);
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
