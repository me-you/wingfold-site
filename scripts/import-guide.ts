// One-time import: splits docs/guide.md and docs/guide.ja.md of the Wingfold
// repository into one Markdown file per docs page (content/<locale>/<slug>.md).
//
//   bun scripts/import-guide.ts            # writes pages that do not exist yet
//   bun scripts/import-guide.ts --force    # overwrites them
//
// After the import, content/ is the source of the docs. Edit it there.
// The English guide is matched by heading text; the Japanese guide by position
// (it has the same headings in the same order).

import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { marked, type Token, type Tokens } from "marked";
import { wingfoldSource } from "./wingfold.ts";

const WINGFOLD = wingfoldSource();
const OUT = join(import.meta.dir, "..", "content");
const force = process.argv.includes("--force");

/** [heading depth, start of the heading text (without backticks), page slug] */
const MAP: [number, string, string][] = [
  [2, "Installing and creating an app", "quick-start"],
  [2, "Commands", "cli"],
  [2, "Writing .wf components", "components"],
  [2, "How the compiler works", "compiler"],
  [2, "Type checking", "type-checking"],
  [2, "Editor support", "editor-support"],
  [3, "Formatting markup", "editor-support"],
  [2, "Kit (server rendering", "kit"],
  [3, "Cookies and response headers", "cookies-headers"],
  [3, "Form submissions", "form-actions"],
  [3, "Request hooks", "middleware"],
  [3, "Middleware (", "middleware"],
  [3, "Validating input", "validation"],
  [3, "Middleware and validation per endpoint", "validation"],
  [3, "The typed client", "typed-client"],
  [3, "Generating OpenAPI", "openapi"],
  [3, "WebSocket", "websocket"],
  [3, "Sessions and authentication", "sessions"],
  [3, "Typed environment variables", "env"],
  [3, "i18n", "i18n"],
  [3, "Built-in middleware", "security"],
  [3, "CSRF", "security"],
  [3, "The development server", "dev-server"],
  [3, "Tests", "testing"],
  [3, "Errors and redirects", "errors-redirects"],
  [3, "Hashed file names", "assets"],
  [3, "Streaming", "streaming"],
  [3, "<script> and JSON-LD", "head"],
  [3, "Prerendering", "prerendering"],
  [3, "Page caching", "page-caching"],
  [3, "Static files", "assets"],
  [3, "Compression", "assets"],
  [3, "CSS (split", "assets"],
  [3, "Image optimization", "assets"],
  [3, "Starting downloads early", "early-hints"],
  [3, "Native on each runtime", "runtimes"],
  [3, "Deployment", "deploying"],
  [3, "Layouts", "routing"],
  [3, "Navigation", "routing"],
  [3, "Server rendering", "rendering"],
  [3, "Hydration", "rendering"],
  [3, "Measurements (against", "performance"],
  [3, "Current limitations of Kit", "limitations"],
  [2, "The JS output", "js-output"],
  [2, "The WASM output", "wasm-output"],
  [3, "Choosing the output", "choosing-output"],
  [2, "Documentation for AI", "ai"],
  [2, "Converting Vue and React", "migration"],
  [2, "Using other frameworks", "npm-libraries"],
  [2, "Comparison with other", "comparison"],
  [2, "The Rust server", "rust-server"],
];

interface Section {
  slug: string;
  depth: number;
  heading: string;
  tokens: Token[];
}

const plain = (s: string) => s.replace(/`/g, "").trim();

/** The headings (depth 2–4) of a guide, in order. marked skips `#` inside code fences. */
function headings(tokens: Token[]): Tokens.Heading[] {
  return tokens.filter((t): t is Tokens.Heading => t.type === "heading" && t.depth >= 2);
}

/** For each heading index, the slug it starts (or undefined). Decided from the English guide. */
function slugsByIndex(en: Tokens.Heading[]): (string | undefined)[] {
  const used = new Set<number>();
  const out = en.map((h) => {
    const i = MAP.findIndex(([d, start], n) => !used.has(n) && d === h.depth && plain(h.text).startsWith(start));
    if (i < 0) return undefined;
    used.add(i);
    return MAP[i][2];
  });
  const missing = MAP.filter((_, n) => !used.has(n));
  if (missing.length) console.warn(`not found in guide.md: ${missing.map((m) => m[1]).join(", ")}`);
  return out;
}

function split(tokens: Token[], slugs: (string | undefined)[]): { intro: Token[]; sections: Section[] } {
  const intro: Token[] = [];
  const sections: Section[] = [];
  let current: Section | null = null;
  let n = -1;
  for (const t of tokens) {
    if (t.type === "heading" && t.depth === 1) continue;
    if (t.type === "heading" && t.depth >= 2) {
      n++;
      const slug = slugs[n];
      if (slug) {
        current = { slug, depth: t.depth, heading: t.text, tokens: [] };
        sections.push(current);
        continue;
      }
    }
    (current ? current.tokens : intro).push(t);
  }
  return { intro, sections };
}

/** Shell blocks made only of npm / npx / cd commands get package manager tabs. */
function isPm(t: Tokens.Code): boolean {
  if (!/^(sh|bash|shell)$/.test((t.lang ?? "").trim())) return false;
  const cmds = t.text
    .split("\n")
    .map((l) => l.replace(/\s#\s.*$/, "").trim())
    .filter((l) => l && !l.startsWith("#"));
  const known = /^(npm (install|i|ci|run [\w:-]+|start|test|create .+)|npx .+|npm (install|i) .+|cd \S+)$/;
  return (
    cmds.some((l) => /^(npm|npx) /.test(l)) && cmds.every((l) => l.split("&&").every((part) => known.test(part.trim())))
  );
}

/** Writes a page: sections joined, headings moved so the page's own sections start at `##`. */
function render(parts: Section[]): string {
  const single = parts.length === 1;
  let out = "";
  for (const s of parts) {
    // single section: its children (depth + 1) become ##; several: each section becomes ##
    const shift = single ? s.depth - 1 : s.depth - 2;
    if (!single) out += `## ${s.heading}\n\n`;
    for (const t of s.tokens) {
      if (t.type === "heading") out += `${"#".repeat(Math.max(2, t.depth - shift))} ${t.text}\n\n`;
      else if (t.type === "code" && isPm(t as Tokens.Code)) out += `\`\`\`sh pm\n${(t as Tokens.Code).text}\n\`\`\`\n`;
      else out += t.raw.endsWith("\n") ? t.raw : `${t.raw}\n`;
    }
    out += "\n";
  }
  return `${out.replace(/\n{3,}/g, "\n\n").trim()}\n`;
}

function write(locale: string, slug: string, text: string) {
  const dir = join(OUT, locale);
  mkdirSync(dir, { recursive: true });
  const file = join(dir, `${slug}.md`);
  if (existsSync(file) && !force) {
    console.log(`skip  ${locale}/${slug}.md (exists; --force overwrites)`);
    return;
  }
  writeFileSync(file, text);
  console.log(`write ${locale}/${slug}.md`);
}

/** The diagnostic code table of the compiler section → the error reference page. */
function errorsPage(sections: Section[], locale: "en" | "ja"): string | null {
  const s = sections.find((x) => x.slug === "compiler");
  const table = s?.tokens.find((t): t is Tokens.Table => t.type === "table" && /WF0\d\d/.test(t.raw));
  if (!table) return null;
  const sev = (v: string) =>
    locale === "ja"
      ? v.includes("error") || v.includes("エラー")
        ? "エラー"
        : "警告"
      : v.includes("error")
        ? "Error"
        : "Warning";
  let out =
    locale === "ja"
      ? "`wingfold check` と `wingfold kit dev` が出す診断コードの一覧です。コード（`WF0xx`）の範囲ごとに分かれています。\n\n"
      : "Every diagnostic code that `wingfold check` and `wingfold kit dev` report. Codes are grouped by range (`WF0xx`).\n\n";
  for (const row of table.rows) {
    const [code, severity, meaning] = row.map((c) => c.text.trim());
    out += `## ${code.replace(/`/g, "")}\n\n`;
    out += `**${sev(severity)}** · ${meaning}\n\n`;
  }
  out +=
    locale === "ja"
      ? "> [!NOTE]\n> 各コードの詳しい説明（原因になる書き方と直し方）は順次追加します。\n"
      : "> [!NOTE]\n> Detailed pages for each code (what causes it and how to fix it) are being added.\n";
  return out;
}

const enTokens = marked.lexer(readFileSync(join(WINGFOLD, "docs/guide.md"), "utf8"));
const enHeadings = headings(enTokens);
const slugs = slugsByIndex(enHeadings);

const guides: ["en" | "ja", Token[]][] = [["en", enTokens]];
const jaPath = join(WINGFOLD, "docs/guide.ja.md");
if (existsSync(jaPath)) {
  const jaTokens = marked.lexer(readFileSync(jaPath, "utf8"));
  const jaHeadings = headings(jaTokens);
  if (jaHeadings.length === enHeadings.length && jaHeadings.every((h, i) => h.depth === enHeadings[i].depth)) {
    guides.push(["ja", jaTokens]);
  } else {
    console.warn(
      `guide.ja.md has a different heading structure (${jaHeadings.length} vs ${enHeadings.length}); Japanese pages were not imported`,
    );
  }
}

for (const [locale, tokens] of guides) {
  const { intro, sections } = split(tokens, slugs);
  const bySlug = new Map<string, Section[]>();
  for (const s of sections) bySlug.set(s.slug, [...(bySlug.get(s.slug) ?? []), s]);
  for (const [slug, parts] of bySlug) write(locale, slug, render(parts));
  const introText = intro
    .map((t) => t.raw)
    .join("")
    .trim();
  if (introText) write(locale, "_guide-intro", `${introText}\n`);
  const errors = errorsPage(sections, locale);
  if (errors) write(locale, "errors", errors);
}
