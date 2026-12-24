// Turns content/<locale>/*.md, the Wingfold examples and parts of the README
// into plain data for the pages (Wingfold has no `{@html}`, so the components
// render every element from this data):
//
//   app/lib/content.server.ts   docs pages, examples and home page snippets
//   app/static/search/<locale>.json   the search index
//
// Run with `bun scripts/content.ts` (the dev and build scripts run it first).
//
// Markdown extras:
//   ```sh pm          npm commands; shown with npm / pnpm / Yarn / Bun tabs
//   ```sh rt=bun      consecutive blocks with rt=… become one block with runtime tabs
//   > [!NOTE] / [!TIP] / [!WARNING]   callouts

import { existsSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from "node:fs";
import { deflateRawSync } from "node:zlib";
import { basename, join } from "node:path";
import { marked, type Token, type Tokens } from "marked";
import { type BundledLanguage, createHighlighter } from "shiki";
import type { Block, Cell, DocPage, Example, Item, Line, Run, Tab, TocEntry, TutorialStep } from "../app/lib/md.ts";
import { type Locale, nav, pages as navPages } from "../app/lib/nav.ts";
import { PM, RT, toPm } from "./pm.ts";
import { wingfoldSource } from "./wingfold.ts";

const ROOT = join(import.meta.dir, "..");
const WINGFOLD = wingfoldSource();
const LOCALES: Locale[] = ["en", "ja"];

const THEME = "github-dark-default";
const LANGS: Record<string, BundledLanguage | "text"> = {
  wf: "svelte",
  svelte: "svelte",
  html: "html",
  ts: "typescript",
  typescript: "typescript",
  js: "javascript",
  javascript: "javascript",
  json: "json",
  jsonc: "jsonc",
  sh: "shellscript",
  bash: "shellscript",
  shell: "shellscript",
  console: "shellscript",
  rust: "rust",
  rs: "rust",
  toml: "toml",
  css: "css",
  yaml: "yaml",
  diff: "diff",
  text: "text",
  txt: "text",
  "": "text",
};
const LABELS: Record<string, string> = {
  wf: ".wf",
  sh: "Terminal",
  bash: "Terminal",
  shell: "Terminal",
  console: "Terminal",
};

const hl = await createHighlighter({
  themes: [THEME],
  langs: [...new Set(Object.values(LANGS).filter((l) => l !== "text"))] as BundledLanguage[],
});

const FG = "#e6edf3";

// ---------- small helpers ----------

let key = 0;
const k = () => ++key;

const ENTITIES: Record<string, string> = {
  "&amp;": "&",
  "&lt;": "<",
  "&gt;": ">",
  "&quot;": '"',
  "&#39;": "'",
  "&nbsp;": " ",
};
const decode = (s: string) => s.replace(/&(amp|lt|gt|quot|#39|nbsp);/g, (m) => ENTITIES[m] ?? m);

function slugify(text: string, used: Map<string, number>): string {
  const base =
    text
      .toLowerCase()
      .replace(/`/g, "")
      .replace(/[^\p{L}\p{N}\s-]/gu, "")
      .trim()
      .replace(/\s+/g, "-") || "section";
  const n = used.get(base) ?? 0;
  used.set(base, n + 1);
  return n ? `${base}-${n + 1}` : base;
}

// ---------- inline ----------

interface Marks {
  b?: boolean;
  i?: boolean;
  href?: string;
}

/** Links inside the docs: guide-relative and `docs/guide.md` links become site paths. */
function link(href: string, locale: Locale): string {
  if (/^(https?:|mailto:|#)/.test(href)) return href;
  const prefix = locale === "en" ? "" : `/${locale}`;
  if (href.startsWith("/")) return prefix + href;
  return href;
}

function runs(tokens: Token[] | undefined, locale: Locale, marks: Marks = {}, out: Run[] = []): Run[] {
  for (const t of tokens ?? []) {
    switch (t.type) {
      case "text":
      case "escape":
        if ("tokens" in t && t.tokens?.length) runs(t.tokens, locale, marks, out);
        else push(out, decode(t.text.replace(/\n/g, " ")), marks);
        break;
      case "codespan":
        out.push({ k: k(), v: decode(t.text), code: true, ...marks });
        break;
      case "strong":
        runs(t.tokens, locale, { ...marks, b: true }, out);
        break;
      case "em":
        runs(t.tokens, locale, { ...marks, i: true }, out);
        break;
      case "del":
        runs(t.tokens, locale, marks, out);
        break;
      case "link":
        runs(t.tokens, locale, { ...marks, href: link(t.href, locale) }, out);
        break;
      case "br":
        push(out, " ", marks);
        break;
      case "html":
        break; // inline HTML tags (<kbd>, <br>) are dropped; their text stays
      case "image":
        push(out, t.text, marks);
        break;
      default:
        if ("text" in t && typeof t.text === "string") push(out, decode(t.text), marks);
    }
  }
  return out;
}

/** Adds text, merged into the previous run when the marks are the same. */
function push(out: Run[], v: string, m: Marks) {
  if (!v) return;
  const last = out[out.length - 1];
  if (last && !last.code && last.b === m.b && last.i === m.i && last.href === m.href) last.v += v;
  else out.push({ k: k(), v, ...m });
}

const textOf = (r: Run[]) => r.map((x) => x.v).join("");

// ---------- code ----------

function lines(code: string, lang: string): Line[] {
  const grammar = LANGS[lang] ?? "text";
  const raw = code.replace(/\n$/, "");
  if (grammar === "text") return raw.split("\n").map((l) => ({ k: k(), s: l ? [{ k: k(), v: l, c: FG }] : [] }));
  const { tokens } = hl.codeToTokens(raw, { lang: grammar, theme: THEME });
  return tokens.map((line) => {
    const s: Line["s"] = [];
    for (const t of line) {
      const c = (t.color ?? FG).toLowerCase();
      const last = s[s.length - 1];
      if (last && (last.c === c || !t.content.trim())) last.v += t.content;
      else s.push({ k: k(), v: t.content, c });
    }
    return { k: k(), s };
  });
}

function codeBlock(text: string, info: string): Block {
  const [lang = "", ...meta] = info.trim().split(/\s+/);
  const label = LABELS[lang] ?? lang;
  if (meta.includes("pm")) {
    const tabs: Tab[] = PM.map((pm) => ({ id: pm.id, label: pm.label, lines: lines(toPm(text, pm.id), lang) }));
    return { k: k(), t: "code", lang: label, group: "pm", tabs };
  }
  const block: Block = {
    k: k(),
    t: "code",
    lang: label,
    group: "",
    tabs: [{ id: "code", label, lines: lines(text, lang) }],
  };
  // ```wf live: a "Run in Playground" link that opens the example as App.wf
  if (meta.includes("live")) block.play = playHash([{ name: "App.wf", code: text.replace(/\n$/, "") }]);
  return block;
}

/** The Playground's `#files=` value: the files as JSON, deflate-raw, base64url (as app.js's pack). */
function playHash(files: { name: string; code: string }[]): string {
  return deflateRawSync(Buffer.from(JSON.stringify(files))).toString("base64url");
}

/** `rt=<runtime>` in the info string. */
const runtimeOf = (info: string) => /(?:^|\s)rt=(\w+)/.exec(info)?.[1];

// ---------- blocks ----------

interface Built {
  blocks: Block[];
  toc: TocEntry[];
}

function blocks(tokens: Token[], locale: Locale): Built {
  const out: Block[] = [];
  const toc: TocEntry[] = [];
  const ids = new Map<string, number>();
  let i = 0;

  while (i < tokens.length) {
    const t = tokens[i];
    switch (t.type) {
      case "heading": {
        const r = runs(t.tokens, locale);
        const d = Math.min(4, Math.max(2, t.depth));
        const id = slugify(textOf(r), ids);
        out.push({ k: k(), t: "h", d, id, r });
        if (d <= 3) toc.push({ k: k(), d, id, text: textOf(r) });
        break;
      }
      case "paragraph":
        out.push({ k: k(), t: "p", r: runs(t.tokens, locale) });
        break;
      case "list":
        list(t as Tokens.List, 0, locale, out);
        break;
      case "code": {
        const rt = runtimeOf(t.lang ?? "");
        if (rt) {
          // consecutive runtime blocks → one block with tabs
          const tabs: Tab[] = [];
          let j = i;
          while (j < tokens.length) {
            const c = tokens[j];
            if (c.type === "space") {
              j++;
              continue;
            }
            const id = c.type === "code" ? runtimeOf(c.lang ?? "") : undefined;
            if (!id || c.type !== "code") break;
            const lang = (c.lang ?? "").split(/\s+/)[0];
            tabs.push({ id, label: RT.find((r) => r.id === id)?.label ?? id, lines: lines(c.text, lang) });
            j++;
          }
          out.push({ k: k(), t: "code", lang: "", group: "rt", tabs });
          i = j;
          continue;
        }
        out.push(codeBlock(t.text, t.lang ?? ""));
        break;
      }
      case "table": {
        const tb = t as Tokens.Table;
        const head: Cell[] = tb.header.map((c) => ({ k: k(), r: runs(c.tokens, locale) }));
        const rows = tb.rows.map((row) => ({ k: k(), c: row.map((c) => ({ k: k(), r: runs(c.tokens, locale) })) }));
        out.push({ k: k(), t: "table", head, rows });
        break;
      }
      case "blockquote": {
        const inner = (t as Tokens.Blockquote).tokens.filter((x) => x.type === "paragraph") as Tokens.Paragraph[];
        const r: Run[] = [];
        for (const p of inner) {
          if (r.length) push(r, " ", {});
          runs(p.tokens, locale, {}, r);
        }
        let kind = "";
        const m = r[0] && /^\[!(NOTE|TIP|WARNING|IMPORTANT|CAUTION)\]\s*/.exec(r[0].v);
        if (m) {
          kind = m[1] === "TIP" ? "tip" : m[1] === "NOTE" || m[1] === "IMPORTANT" ? "note" : "warning";
          r[0].v = r[0].v.slice(m[0].length);
          if (!r[0].v) r.shift();
        }
        out.push({ k: k(), t: "quote", r, kind });
        break;
      }
      case "hr":
        out.push({ k: k(), t: "hr" });
        break;
      case "html": {
        const text = decode(t.text.replace(/<[^>]+>/g, "").trim());
        if (text) out.push({ k: k(), t: "p", r: [{ k: k(), v: text }] });
        break;
      }
      default:
        break;
    }
    i++;
  }
  return { blocks: out, toc };
}

/** Lists are flattened to items with a depth. A code block inside a list ends the list there. */
function list(l: Tokens.List, depth: number, locale: Locale, out: Block[], ctx: { cur: Block | null } = { cur: null }) {
  const add = (item: Item) => {
    if (!ctx.cur) {
      ctx.cur = { k: k(), t: "list", o: l.ordered, items: [] };
      out.push(ctx.cur);
    }
    (ctx.cur.items as Item[]).push(item);
  };
  for (const item of l.items) {
    const r: Run[] = [];
    for (const t of item.tokens) {
      if (t.type === "text" || t.type === "paragraph") {
        if (r.length) push(r, " ", {});
        runs("tokens" in t && t.tokens ? t.tokens : [t], locale, {}, r);
      }
    }
    if (r.length) add({ k: k(), d: depth, r });
    for (const t of item.tokens) {
      if (t.type === "list") list(t as Tokens.List, depth + 1, locale, out, ctx);
      else if (t.type === "code") {
        out.push(codeBlock(t.text, t.lang ?? ""));
        ctx.cur = null;
      }
    }
  }
}

// ---------- docs pages ----------

function readPage(locale: Locale, slug: string): string | null {
  const file = join(ROOT, "content", locale, `${slug}.md`);
  return existsSync(file) ? readFileSync(file, "utf8") : null;
}

/** `---\ndescription: …\n---` at the top (optional). */
function frontmatter(src: string): { meta: Record<string, string>; body: string } {
  const m = /^---\n([\s\S]*?)\n---\n/.exec(src);
  if (!m) return { meta: {}, body: src };
  const meta: Record<string, string> = {};
  for (const line of m[1].split("\n")) {
    const i = line.indexOf(":");
    if (i > 0) meta[line.slice(0, i).trim()] = line.slice(i + 1).trim();
  }
  return { meta, body: src.slice(m[0].length) };
}

const docs: Record<string, DocPage> = {};
const search: Record<Locale, { t: string; u: string; g: string; h: [string, string][] }[]> = { en: [], ja: [] };
const missing: string[] = [];

for (const locale of LOCALES) {
  for (const group of nav) {
    for (const p of group.pages) {
      let src = readPage(locale, p.slug);
      let fallback = false;
      if (src === null && locale !== "en") {
        src = readPage("en", p.slug);
        fallback = true;
      }
      if (src === null) {
        missing.push(`${locale}/${p.slug}`);
        src = locale === "ja" ? "このページは準備中です。\n" : "This page is being written.\n";
      }
      const { meta, body } = frontmatter(src);
      const built = blocks(marked.lexer(body), fallback ? "en" : locale);
      const firstP = built.blocks.find((b) => b.t === "p");
      const description = meta.description ?? (firstP ? textOf(firstP.r ?? []).slice(0, 160) : "");
      docs[`${locale}:${p.slug}`] = {
        slug: p.slug,
        title: p[locale],
        description,
        lead: meta.description ?? "",
        ...built,
        fallback,
      };
      search[locale].push({
        t: p[locale],
        u: `${locale === "en" ? "" : `/${locale}`}/docs/${p.slug}`,
        g: group[locale],
        h: built.toc.map((e) => [e.text, e.id]),
      });
    }
  }
}

// ---------- examples ----------

const EXAMPLE_GROUPS: [string, string[]][] = [
  ["basics", ["Counter", "ClassToggle", "Theme", "ThemeLabel", "Focus", "Twin"]],
  ["lists", ["TodoList", "TodoItem", "Tasks", "Rows", "Roster", "Sorter", "Filter", "Reorder"]],
  ["apps", ["Board", "Ledger", "Loader"]],
];

// Examples that need props get a small App.wf that uses them in the Playground.
const DEMOS: Record<string, string> = {
  TodoItem: `<script lang="ts">
  import TodoItem from "./TodoItem.wf"
  import { todos } from "./todos.wf.ts"

  todos.push({ id: 1, title: "Read the docs", done: false }, { id: 2, title: "Try the Playground", done: true })
</script>

<p>Click an item to toggle it.</p>
<ul>
  {#each todos as todo (todo.id)}
    <TodoItem todo={todo} />
  {/each}
</ul>
`,
  TodoList: `<script lang="ts">
  import TodoList from "./TodoList.wf"
</script>

{#snippet header()}
  <h2>My todos</h2>
{/snippet}

<TodoList header={header} />
`,
};

/** The example's own local imports (./X.wf, ./x.wf.ts), and theirs. */
function localFiles(dir: string, file: string, seen = new Set<string>()): { name: string; code: string }[] {
  const out: { name: string; code: string }[] = [];
  const code = readFileSync(join(dir, file), "utf8");
  for (const m of code.matchAll(/from\s+["']\.\/([\w.-]+\.wf(?:\.ts)?)["']/g)) {
    const dep = m[1];
    if (seen.has(dep) || !existsSync(join(dir, dep))) continue;
    seen.add(dep);
    out.push({ name: dep, code: readFileSync(join(dir, dep), "utf8") }, ...localFiles(dir, dep, seen));
  }
  return out;
}

const examples: Example[] = [];
const exDir = join(WINGFOLD, "examples");
if (existsSync(exDir)) {
  for (const file of readdirSync(exDir)
    .filter((f) => f.endsWith(".wf") && !f.startsWith("."))
    .sort()) {
    const name = basename(file, ".wf");
    const code = readFileSync(join(exDir, file), "utf8");
    const group = EXAMPLE_GROUPS.find(([, names]) => names.includes(name))?.[0] ?? "more";
    const deps = localFiles(exDir, file, new Set([file]));
    const files = DEMOS[name]
      ? [{ name: "App.wf", code: DEMOS[name] }, { name: file, code }, ...deps]
      : [{ name: file, code }, ...deps]; // the entry is the first .wf when there is no App.wf
    examples.push({
      slug: name.toLowerCase(),
      file,
      source: code,
      files,
      group,
      lines: code.trimEnd().split("\n").length,
      code: { k: k(), t: "code", lang: file, group: "", tabs: [{ id: "code", label: file, lines: lines(code, "wf") }] },
    });
  }
} else {
  console.warn(`examples not found: ${exDir} (set WINGFOLD_PATH)`);
}

// Apps of several files that live in this site: content/examples/<name>/ (App.wf first).
const appDir = join(ROOT, "content/examples");
if (existsSync(appDir)) {
  for (const dir of readdirSync(appDir).sort()) {
    const path = join(appDir, dir);
    if (!existsSync(join(path, "App.wf"))) continue;
    const names = readdirSync(path)
      .filter((f) => !f.startsWith(".") && /\.wf(\.ts)?$/.test(f))
      .sort((a, b) => (a === "App.wf" ? -1 : b === "App.wf" ? 1 : a.localeCompare(b)));
    const files = names.map((f) => ({ name: f, code: readFileSync(join(path, f), "utf8") }));
    const code = files[0].code;
    examples.push({
      slug: dir,
      file: dir,
      source: code,
      files,
      group: "apps",
      local: true,
      lines: files.reduce((n, f) => n + f.code.trimEnd().split("\n").length, 0),
      code: {
        k: k(),
        t: "code",
        lang: "wf",
        group: "",
        tabs: files.map((f) => ({
          id: f.name,
          label: f.name,
          lines: lines(f.code, f.name.endsWith(".ts") ? "ts" : "wf"),
        })),
      },
    });
  }
}

// ---------- tutorial ----------
// content/tutorial/<locale>/<NN-slug>.md (frontmatter: title, chapter) and
// content/tutorial/code/<NN-slug>/app.wf (start) and solution.wf (optional); other .wf /
// .wf.ts files there open next to App.wf (the solution changes App.wf only).

const tutorial: Record<Locale, TutorialStep[]> = { en: [], ja: [] };
const tutDir = join(ROOT, "content/tutorial");
const tutSlugs = existsSync(join(tutDir, "en"))
  ? readdirSync(join(tutDir, "en"))
      .filter((f) => f.endsWith(".md"))
      .map((f) => basename(f, ".md"))
      .sort()
  : [];
const readIf = (f: string) => (existsSync(f) ? readFileSync(f, "utf8") : "");
for (const locale of LOCALES) {
  tutSlugs.forEach((slug, i) => {
    let src = readIf(join(tutDir, locale, `${slug}.md`));
    let lang: Locale = locale;
    if (!src) {
      src = readIf(join(tutDir, "en", `${slug}.md`));
      lang = "en";
    }
    const { meta, body } = frontmatter(src);
    const url = slug.replace(/^\d+-/, "");
    tutorial[locale].push({
      slug: url,
      n: i + 1,
      title: meta.title ?? url,
      chapter: meta.chapter ?? "",
      blocks: blocks(marked.lexer(body), lang).blocks,
      code: readIf(join(tutDir, "code", slug, "app.wf")),
      solution: readIf(join(tutDir, "code", slug, "solution.wf")),
      files: existsSync(join(tutDir, "code", slug))
        ? readdirSync(join(tutDir, "code", slug))
            .filter((f) => /\.wf(\.ts)?$/.test(f) && f !== "app.wf" && f !== "solution.wf")
            .sort()
            .map((f) => ({ name: f, code: readFileSync(join(tutDir, "code", slug, f), "utf8") }))
        : [],
    });
  });
}

// ---------- home page snippets ----------

/** The repository on GitHub: where the README's relative links (`compare/`, `docs/guide.md`) point on the site. */
const REPO = "https://github.com/me-you/wingfold/tree/main/";

/** The README's `##` sections by heading. Relative links become links into the repository. */
function readme(locale: Locale): Map<string, Tokens.Generic[]> {
  const file = join(WINGFOLD, locale === "en" ? "README.md" : `README.${locale}.md`);
  const sections = new Map<string, Token[]>();
  if (!existsSync(file)) return sections;
  const text = readFileSync(file, "utf8").replace(
    /\]\((?!https?:|\/|#|mailto:)([^)\s]+)\)/g,
    (_, path: string) => `](${REPO}${path.replace(/^\.\//, "")})`,
  );
  let current: Token[] | undefined;
  for (const t of marked.lexer(text)) {
    if (t.type === "heading" && t.depth === 2) sections.set(t.text, (current = []));
    else current?.push(t);
  }
  return sections;
}

/** The README's headings the home page takes sections from, per language. */
const README_HEADINGS: Record<Locale, { component: string; performance: string }> = {
  en: { component: "A component", performance: "Performance" },
  ja: { component: "コンポーネント", performance: "性能" },
};

const sample = `<script lang="ts">
  let count = $state<i32>(0)
  let double = $derived(count * 2)
</script>

<button onclick={() => count++}>
  Clicked {count} times
</button>
<p>Double: {double}</p>

<style>
  button { font-weight: 600 }
</style>`;

const home: Record<string, { create: Block; component: Block; performance: Block[] }> = {};
for (const locale of LOCALES) {
  const sections = readme(locale);
  const names = README_HEADINGS[locale];
  if (sections.size && (!sections.has(names.component) || !sections.has(names.performance))) {
    throw new Error(
      `README (${locale}): no "## ${names.component}" or "## ${names.performance}" section for the home page`,
    );
  }
  const perfSection = sections.get(names.performance);
  const perf = perfSection ? blocks(perfSection, locale).blocks : [];
  const fromReadme = sections.get(names.component)?.find((t) => t.type === "code") as Tokens.Code | undefined;
  home[locale] = {
    create: codeBlock("npx @wingfold/cli create my-app\ncd my-app\nnpm install\nnpm run dev", "sh pm"),
    component: codeBlock(fromReadme?.text ?? sample, "wf"),
    performance: perf,
  };
}

// ---------- write ----------

const header = "// Written by scripts/content.ts from content/ and the Wingfold repository. Do not edit.\n";
const out = `${header}import type { Block, DocPage, Example, TutorialStep } from "./md.ts";

export const docs: Record<string, DocPage> = ${JSON.stringify(docs)};

export const examples: Example[] = ${JSON.stringify(examples)};

export const home: Record<string, { create: Block; component: Block; performance: Block[] }> = ${JSON.stringify(home)};

export const tutorial: Record<string, TutorialStep[]> = ${JSON.stringify(tutorial)};
`;
writeFileSync(join(ROOT, "app/lib/content.server.ts"), out);

mkdirSync(join(ROOT, "app/static/search"), { recursive: true });
for (const locale of LOCALES)
  writeFileSync(join(ROOT, `app/static/search/${locale}.json`), JSON.stringify(search[locale]));

const size = (Buffer.byteLength(out) / 1024).toFixed(0);
console.log(
  `content: ${navPages.length} pages × ${LOCALES.length} languages, ${examples.length} examples (${size} KB)`,
);
if (missing.length) console.warn(`not written yet: ${missing.join(", ")}`);
