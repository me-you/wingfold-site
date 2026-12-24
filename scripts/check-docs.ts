// bun scripts/check-docs.ts: checks the documentation before it is built.
//
//   - links: /docs/<slug> points to a page that exists; no relative links left from the README
//   - "sh pm" blocks: every command converts for pnpm, Yarn and Bun
//   - ```ts blocks: no name declared twice at the top level (a copied block must compile)
//   - ```wf blocks: each self-contained example passes `wingfold check` with no error
//   - ja / en: the same pages, with the same number of ## headings and code blocks
//   - engines: Counter → dynamic JS, Twin → static JS, Sorter → WASM, `worker` with nothing for WASM → WF406,
//     --wasm-load embed → no .wasm, --worker-files → <Name>.heavy.js
//   - diagnostics: every WF code of the compiler has a section in errors.md
//   - versions: the npm packages and the Playground's crates are one version of Wingfold
//   - CLI: every option in `wingfold --help` is in cli.md
//
// Exits with 1 and a list of problems when anything fails.

import { existsSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { pages } from "../app/lib/nav.ts";
import { PM, toPm } from "./pm.ts";
import { installed, wingfoldSource } from "./wingfold.ts";

const root = join(import.meta.dir, "..");
const wingfold = wingfoldSource();
const content = join(root, "content");
const problems: string[] = [];
const slugs = new Set(pages.map((p) => p.slug));
// Pages that are not under /docs.
const otherPaths = ["/", "/docs", "/examples", "/playground", "/tutorial"];

interface Block {
  lang: string;
  info: string;
  code: string;
  line: number;
}

function blocksOf(text: string): Block[] {
  const out: Block[] = [];
  const lines = text.split("\n");
  for (let i = 0; i < lines.length; i++) {
    const m = /^```(\S*)\s*(.*)$/.exec(lines[i]);
    if (!m || !m[1]) continue;
    const start = i;
    const body: string[] = [];
    for (i++; i < lines.length && !lines[i].startsWith("```"); i++) body.push(lines[i]);
    out.push({ lang: m[1], info: m[2], code: body.join("\n"), line: start + 1 });
  }
  return out;
}

/** The text outside code blocks (links in code are not links). */
function prose(text: string): string {
  return text.replace(/^```[\s\S]*?^```/gm, "").replace(/`[^`\n]*`/g, "");
}

function files(dir: string): string[] {
  return readdirSync(dir)
    .filter((f) => f.endsWith(".md"))
    .sort();
}

const wfExamples: { file: string; line: number; code: string }[] = [];

for (const section of ["", "tutorial"]) {
  const base = section ? join(content, section) : content;
  const byLang: Record<string, string[]> = {};
  for (const lang of ["ja", "en"]) {
    const dir = join(base, lang);
    byLang[lang] = files(dir);
    for (const f of byLang[lang]) {
      const where = `${section ? `${section}/` : ""}${lang}/${f}`;
      const text = readFileSync(join(dir, f), "utf8");

      // Links.
      for (const m of prose(text).matchAll(/\]\(([^)\s]+)\)/g)) {
        const href = m[1];
        if (/^(https?:|mailto:|#)/.test(href)) continue;
        if (!href.startsWith("/")) {
          problems.push(`${where}: a relative link "${href}" (write /docs/… or a full URL)`);
          continue;
        }
        const path = href.split("#")[0];
        const doc = /^\/docs\/([\w-]+)$/.exec(path);
        if (doc ? !slugs.has(doc[1]) : !otherPaths.some((p) => path === p || path.startsWith(`${p}/`))) {
          problems.push(`${where}: a link to "${href}", which is not a page`);
        }
      }

      for (const b of blocksOf(text)) {
        // Package manager tabs.
        if (b.info.split(/\s+/).includes("pm")) {
          for (const pm of PM) {
            try {
              toPm(b.code, pm.id);
            } catch (e) {
              problems.push(`${where}:${b.line}: ${(e as Error).message}`);
            }
          }
        }
        // Names declared twice in one TypeScript block.
        if (b.lang === "ts" || b.lang === "js") {
          const seen = new Map<string, number>();
          for (const line of b.code.split("\n")) {
            // A value and a type may share a name (`const NewTodo` and `type NewTodo`).
            const names: string[] = [];
            const decl =
              /^(?:export\s+)?(?:declare\s+)?(const|let|var|function|class|interface|type|enum)\s+([A-Za-z_$][\w$]*)/.exec(
                line,
              );
            if (decl) names.push(`${decl[1] === "type" || decl[1] === "interface" ? "type" : "value"} ${decl[2]}`);
            const imp =
              /^import\s+(type\s+)?(?:([A-Za-z_$][\w$]*)\s*,?\s*)?(?:\{([^}]*)\})?(?:\*\s+as\s+([A-Za-z_$][\w$]*))?\s+from/.exec(
                line,
              );
            if (imp) {
              const space = imp[1] ? "type" : "value";
              if (imp[2]) names.push(`${space} ${imp[2]}`);
              if (imp[4]) names.push(`${space} ${imp[4]}`);
              for (const part of (imp[3] ?? "").split(",")) {
                const typeOnly = /^\s*type\s+/.test(part);
                const n = part
                  .trim()
                  .replace(/^type\s+/, "")
                  .split(/\s+as\s+/)
                  .pop()
                  ?.trim();
                if (n) names.push(`${typeOnly ? "type" : space} ${n}`);
              }
            }
            for (const n of names) seen.set(n, (seen.get(n) ?? 0) + 1);
          }
          for (const [n, count] of seen) {
            if (count > 1)
              problems.push(
                `${where}:${b.line}: \`${n.split(" ")[1]}\` is declared ${count} times in one code block (split it)`,
              );
          }
        }
        // Self-contained components: no imports of other files of the example.
        if (
          b.lang === "wf" &&
          /<script/.test(b.code) &&
          !/from\s+["']\.\.?\//.test(b.code) &&
          !/^\s*[.…]{3}/m.test(b.code)
        ) {
          wfExamples.push({ file: where, line: b.line, code: b.code });
        }
      }

      // ja / en: the same structure.
      if (lang === "en") {
        let ja: string;
        try {
          ja = readFileSync(join(base, "ja", f), "utf8");
        } catch {
          continue;
        }
        const count = (t: string) => ({ h2: (t.match(/^## /gm) ?? []).length, code: blocksOf(t).length });
        const a = count(ja);
        const b = count(text);
        if (a.h2 !== b.h2)
          problems.push(`${section ? `${section}/` : ""}{ja,en}/${f}: ${a.h2} and ${b.h2} "##" headings`);
        if (a.code !== b.code)
          problems.push(`${section ? `${section}/` : ""}{ja,en}/${f}: ${a.code} and ${b.code} code blocks`);
      }
    }
  }
  for (const f of byLang.ja)
    if (!byLang.en.includes(f)) problems.push(`${section ? `${section}/` : ""}en/${f}: missing (ja has it)`);
  for (const f of byLang.en)
    if (!byLang.ja.includes(f)) problems.push(`${section ? `${section}/` : ""}ja/${f}: missing (en has it)`);
}

const wfScript = join(import.meta.dir, "wf.ts");
function wf(args: string[]) {
  const proc = Bun.spawnSync(["bun", wfScript, ...args], { stdout: "pipe", stderr: "pipe" });
  return { code: proc.exitCode, out: proc.stdout.toString(), err: proc.stderr.toString() };
}

const tmp = mkdtempSync(join(tmpdir(), "wf-docs-"));
let checked = 0;
try {
  // The components: one file each, checked together.
  const dir = join(tmp, "examples");
  mkdirSync(dir);
  const where = new Map<string, string>();
  wfExamples.forEach((e, i) => {
    const name = `Example${i}.wf`;
    writeFileSync(join(dir, name), e.code);
    where.set(name, `${e.file}:${e.line}`);
  });
  if (wfExamples.length) {
    const r = wf(["check", dir, "--json"]);
    let result: { diagnostics?: unknown; files?: unknown } | undefined;
    try {
      result = JSON.parse(r.out);
    } catch {
      problems.push(`wingfold check printed no JSON (exit ${r.code}):\n${r.err}${r.out}`);
    }
    if (result) {
      if (!Array.isArray(result.diagnostics)) problems.push("wingfold check --json: `diagnostics` is not an array");
      else if (typeof result.files !== "number" || result.files < wfExamples.length) {
        problems.push(`wingfold check looked at ${String(result.files)} file(s), not ${wfExamples.length}`);
      } else {
        checked = result.files;
        for (const d of result.diagnostics as {
          file: string;
          line: number;
          severity: string;
          code: string;
          message: string;
        }[]) {
          if (d.severity !== "error") continue;
          const name = d.file.split(/[\\/]/).pop() ?? "";
          problems.push(`${where.get(name) ?? name} (line ${d.line} of the block): ${d.code} ${d.message}`);
        }
        const errors = (result.diagnostics as { severity: string }[]).some((d) => d.severity === "error");
        if (r.code !== 0 && !errors) problems.push(`wingfold check exited with ${r.code} and no error:\n${r.err}`);
      }
    }
  }

  // Engines: what the pages say `wingfold build` chooses is what it chooses.
  const examples = join(wingfold, "examples");
  const engine = (name: string, src: string, extra: string[] = []) => {
    const d = join(tmp, `engine-${name}`);
    mkdirSync(d);
    writeFileSync(join(d, `${name}.wf`), src);
    return { ...wf(["build", d, "--out", join(d, "out"), ...extra]), out: join(d, "out") };
  };
  const counter = engine("Counter", readFileSync(join(examples, "Counter.wf"), "utf8"));
  if (!/auto → JS with run-time dependency tracking/.test(counter.err))
    problems.push(`engines: Counter is not dynamic JS:\n${counter.err}`);
  const twin = engine("Twin", readFileSync(join(examples, "Twin.wf"), "utf8"));
  if (!/auto → static JS/.test(twin.err))
    problems.push(`engines: Twin (a list of records) is not static JS:\n${twin.err}`);
  const sorter = engine("Sorter", readFileSync(join(examples, "Sorter.wf"), "utf8"));
  if (!/auto → WASM \(sorts an array\)/.test(sorter.err)) problems.push(`engines: Sorter is not WASM:\n${sorter.err}`);
  const embed = engine("Embed", readFileSync(join(examples, "Sorter.wf"), "utf8"), ["--wasm-load", "embed"]);
  if (embed.code !== 0 || readdirSync(embed.out).some((f) => f.endsWith(".wasm")))
    problems.push("engines: --wasm-load embed still writes a .wasm file");
  const noWasm = engine("Worker", `<script lang="ts" worker>\n  const label = "hi"\n</script>\n<p>{label}</p>\n`);
  if (noWasm.code === 0 || !noWasm.err.includes("WF406"))
    problems.push("engines: `worker` with nothing for WASM is not WF406");
  const heavy = engine(
    "Heavy",
    `<script lang="ts">\n  let xs = $state([3, 1, 2])\n  let sum = $derived.heavy(xs.reduce((a, b) => a + b, 0))\n</script>\n<p>{sum}</p>\n`,
    ["--worker-files"],
  );
  if (heavy.code !== 0 || !existsSync(join(heavy.out, "Heavy.heavy.js")))
    problems.push("engines: --worker-files writes no Heavy.heavy.js");
} finally {
  rmSync(tmp, { recursive: true, force: true });
}

// Diagnostics: every code the compiler has is on the errors page.
const crates = join(wingfold, "crates");
const codes = new Set<string>();
const walk = (d: string) => {
  for (const e of readdirSync(d, { withFileTypes: true })) {
    if (e.isDirectory()) {
      if (e.name !== "target") walk(join(d, e.name));
    } else if (e.name.endsWith(".rs")) {
      for (const m of readFileSync(join(d, e.name), "utf8").matchAll(/"(WF\d{3})"/g)) codes.add(m[1]);
    }
  }
};
if (existsSync(crates)) walk(crates);
if (codes.size === 0) problems.push(`diagnostics: no WF codes found under ${crates}`);
for (const lang of ["ja", "en"]) {
  const page = readFileSync(join(content, lang, "errors.md"), "utf8");
  for (const c of [...codes].sort()) {
    if (!new RegExp(`^#+ .*\\b${c}\\b`, "m").test(page)) problems.push(`${lang}/errors.md: ${c} has no section`);
  }
}

// One version of Wingfold everywhere: npm's packages and the Playground's compiler.
const version = installed("cli");
for (const name of ["kit", "runtime"]) {
  if (installed(name) !== version)
    problems.push(
      `versions: @wingfold/${name} is ${installed(name)}, @wingfold/cli ${version} (bun run upgrade:wingfold)`,
    );
}
for (const m of readFileSync(join(root, "playground/compiler/Cargo.lock"), "utf8").matchAll(
  /name = "(wingfold_(?!playground)\w+)"\nversion = "([^"]+)"/g,
)) {
  if (m[2] !== version)
    problems.push(
      `versions: ${m[1]} of the Playground is ${m[2]}, @wingfold/cli ${version} (bun run upgrade:wingfold)`,
    );
}

// CLI options: every option in the usage is on the CLI page.
const usage = wf(["--help"]);
const options = new Set([...`${usage.out}${usage.err}`.matchAll(/(?<![\w-])--[a-z][-a-z]*/g)].map((m) => m[0]));
if (options.size === 0) problems.push("cli: the usage lists no options");
for (const lang of ["ja", "en"]) {
  const page = readFileSync(join(content, lang, "cli.md"), "utf8");
  for (const o of [...options].sort()) {
    if (!new RegExp(`${o}(?![-a-z])`).test(page)) problems.push(`${lang}/cli.md: ${o} is not described`);
  }
}

if (problems.length) {
  console.error(`docs: ${problems.length} problem(s)\n${problems.map((p) => `  - ${p}`).join("\n")}`);
  process.exit(1);
}
console.log(
  `docs: links, package manager commands, ${checked} components, engines, ${codes.size} diagnostics, ${options.size} CLI options and ja/en structure OK`,
);
