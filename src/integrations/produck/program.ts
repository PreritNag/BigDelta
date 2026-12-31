import { z } from "zod";
import { check } from "../../db";
import { digest } from "../../documents";
// Only immutable, operator-reviewed code. No interpolation, model output or free-form JS.
export function program(payload: Record<string, unknown>) {
  const { code } = z
    .object({ code: z.string().max(3000) })
    .strict()
    .parse(payload);
  check(
    !/\b(?:eval|Function|fetch|import|require|constructor|globalThis|process|while|for)\b/i.test(
      code,
    ) &&
      process.env.PRODUCK_REVIEWED_CODE_SHA256?.split(",").includes(
        digest(code),
      ) &&
      /^async\s*\(\s*\)\s*=>\s*[a-zA-Z]\w*\(\s*\{[^{}()$`;\\]*\}\s*\)$/.test(
        code,
      ),
    "Unreviewed program",
  );
  JSON.parse(code.slice(code.indexOf("{"), code.lastIndexOf("}") + 1));
  return code;
}
