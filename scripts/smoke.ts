/**
 * pnpm smoke https://ask-habib.vercel.app               -> pages, CV, API validation (free)
 * pnpm smoke <url> --production                         -> also: the site may be indexed
 * pnpm smoke <url> --preview                            -> also: the site may not be indexed
 * pnpm smoke <url> --ask                                -> also one real question (uses quota)
 */
import { parseArgs } from "node:util";

import { runSmoke } from "@/lib/smoke/checks";

async function main() {
  const { values, positionals } = parseArgs({
    allowPositionals: true,
    options: {
      ask: { type: "boolean", default: false },
      production: { type: "boolean", default: false },
      preview: { type: "boolean", default: false },
    },
  });
  if (values.production && values.preview)
    throw new Error("Use --production or --preview, not both.");
  const [target, ...extra] = positionals;
  if (!target || extra.length > 0) {
    throw new Error("Usage: pnpm smoke <url> [--production|--preview] [--ask]");
  }
  const base = new URL(target);
  const indexable = values.production ? true : values.preview ? false : undefined;

  const results = await runSmoke(base, { ask: values.ask, indexable });
  for (const r of results) console.log(`${r.ok ? "PASS" : "FAIL"} ${r.name}: ${r.detail}`);
  const failed = results.filter((r) => !r.ok).length;
  console.log(
    failed === 0 ? `\nAll ${results.length} checks passed.` : `\n${failed} check(s) failed.`,
  );
  process.exitCode = failed === 0 ? 0 : 1;
}

main().catch((error: unknown) => {
  console.error(error instanceof Error ? error.message : error);
  process.exitCode = 1;
});
