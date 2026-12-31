import { readFileSync, writeFileSync, mkdirSync } from "node:fs";
import { getDocument } from "pdfjs-dist/legacy/build/pdf.mjs";
mkdirSync("data", { recursive: true });
for (const f of process.argv.slice(2)) {
  const pdf = await getDocument({
    data: new Uint8Array(readFileSync(f)),
    verbosity: 0,
  }).promise;
  const pages = [];
  for (let i = 1; i <= pdf.numPages; i++) {
    const p = await pdf.getPage(i);
    pages.push(
      (await p.getTextContent()).items
        .map((t) => t.str)
        .join(" ")
        .replace(/\s+/g, " "),
    );
  }
  writeFileSync(
    "data/" + f.split("/").pop() + ".txt",
    pages.map((p, i) => "Page " + (i + 1) + " " + p).join("\n"),
  );
}
