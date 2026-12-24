// The Playground and the Tutorial editor. Started by lib/Playground.wf after hydration:
//
//   const stop = start(root, { mode: "playground" | "tutorial" | "example", code, solution, examples, files });
//
// Everything runs in the browser: the Wingfold compiler is a WebAssembly module
// (compiler.wasm, built from playground/compiler), the editor is CodeMirror
// (editor.js), and the preview runs the compiled files with @wingfold/runtime
// (runtime.js) inside a sandboxed iframe.
// Classes made here start with `pg-` (styles in src/playground.css, kept by the css safelist).

const BASE = "/playground/";
const ENGINES = ["auto", "static", "wasm", "dynamic"];
const ENTRY = "App.wf";
const NAME = /^[A-Za-z][\w-]*\.(wf|wf\.ts|ts)$/;

const TEXT = {
  en: {
    compiling: "Compiling…",
    compiled: (ms, engine) => `Compiled in ${ms} ms · ${engine}`,
    errors: (n) => `${n} ${n === 1 ? "error" : "errors"}`,
    loading: "Loading the compiler…",
    failed: "The compiler could not be loaded.",
    copied: "Link copied",
    noProblems: "No problems.",
    noWasm: "This file has no WebAssembly part. Choose the WASM engine, or add heavy computation.",
    noServer: "No server output for this file.",
    runtimeError: "Runtime error",
    newFile: "File name (.wf, .wf.ts or .ts)",
    rename: "New name",
    badName: "Use a name like Card.wf, store.wf.ts or utils.ts that is not taken.",
    remove: (n) => `Delete ${n}?`,
    cycle: "Files import each other in a cycle.",
    engines: { Auto: "auto", StaticJs: "static JS", Wasm: "WebAssembly", Js: "dynamic JS" },
  },
  ja: {
    compiling: "コンパイル中…",
    compiled: (ms, engine) => `${ms} ms でコンパイル · ${engine}`,
    errors: (n) => `エラー ${n} 件`,
    loading: "コンパイラを読み込んでいます…",
    failed: "コンパイラを読み込めませんでした。",
    copied: "リンクをコピーしました",
    noProblems: "問題はありません。",
    noWasm: "このファイルには WebAssembly の部分がありません。WASM エンジンを選ぶか、重い計算を加えてください。",
    noServer: "このファイルにはサーバー出力がありません。",
    runtimeError: "実行時エラー",
    newFile: "ファイル名（.wf・.wf.ts・.ts）",
    rename: "新しい名前",
    badName: "Card.wf・store.wf.ts・utils.ts のような、まだ使われていない名前にしてください。",
    remove: (n) => `${n} を削除しますか？`,
    cycle: "ファイルが循環して import しています。",
    engines: { Auto: "auto", StaticJs: "静的 JS", Wasm: "WebAssembly", Js: "動的 JS" },
  },
};

const TEMPLATES = {
  wf: (name) => `<script lang="ts">
  let { label = "${name}" }: { label?: string } = $props()
</script>

<div class="box">{label}</div>

<style>
  .box { padding: 8px 12px; border: 1px solid #ccc; border-radius: 8px }
</style>
`,
  module: () => `export const counter = $state({ count: 0 })

export function increment() {
  counter.count++
}
`,
  ts: () => `export function greet(name: string): string {
  return "Hello, " + name
}
`,
};

/** The module key the compiler writes in imports: Card.wf → Card.js, store.wf.ts → store.js. */
const moduleKey = (name) => `${name.replace(/\.(wf\.ts|wf|ts)$/, "")}.js`;
const componentName = (name) => {
  const stem = name.replace(/\.(wf\.ts|wf|ts)$/, "").replace(/[^\w]/g, "_");
  return /^[A-Za-z_]/.test(stem) ? stem : `C_${stem}`;
};

// ---------- loading (once per page) ----------

let compilerPromise;
let runtimePromise;
let editorPromise;

function loadCompiler() {
  compilerPromise ??= (async () => {
    const res = await fetch(`${BASE}compiler.wasm`);
    if (!res.ok) throw new Error(`compiler.wasm: ${res.status}`);
    const mod = await WebAssembly.compileStreaming(res).catch(async () =>
      WebAssembly.compile(await (await fetch(`${BASE}compiler.wasm`)).arrayBuffer()),
    );
    // A dependency of oxc links wasm-bindgen imports it never calls while compiling.
    const imports = {};
    for (const i of WebAssembly.Module.imports(mod)) {
      imports[i.module] ??= {};
      imports[i.module][i.name] = () => {
        throw new Error(`not available in the browser: ${i.name}`);
      };
    }
    const { exports: x } = await WebAssembly.instantiate(mod, imports);
    const enc = new TextEncoder();
    const dec = new TextDecoder();
    const put = (s) => {
      const b = enc.encode(s);
      const p = x.alloc(b.length);
      new Uint8Array(x.memory.buffer, p, b.length).set(b);
      return [p, b.length];
    };
    const take = (r) => {
      const rp = Number(r >> 32n);
      const rl = Number(r & 0xffffffffn);
      const out = JSON.parse(dec.decode(new Uint8Array(x.memory.buffer, rp, rl)));
      x.dealloc(rp, rl);
      return out;
    };
    const compile = (name, source, engine) => {
      const e = Math.max(0, ENGINES.indexOf(engine));
      const [sp, sl] = put(source);
      let out;
      if (x.compile_file) {
        const [np, nl] = put(name);
        out = take(x.compile_file(sp, sl, np, nl, e, 1));
        x.dealloc(np, nl);
      } else {
        // an older compiler.wasm: components only
        out = take(x.compile(sp, sl, e, 1));
      }
      x.dealloc(sp, sl);
      return out;
    };
    /** A component as TypeScript, with its position map (see playground/compiler). */
    compile.shadow = (source) => {
      if (!x.shadow) return { code: null, map: null };
      const [sp, sl] = put(source);
      const out = take(x.shadow(sp, sl));
      x.dealloc(sp, sl);
      return out;
    };
    compile.env = () => {
      if (!x.env_dts) return "";
      const r = x.env_dts();
      const rp = Number(r >> 32n);
      const rl = Number(r & 0xffffffffn);
      const text = dec.decode(new Uint8Array(x.memory.buffer, rp, rl));
      x.dealloc(rp, rl);
      return text;
    };
    return compile;
  })();
  return compilerPromise;
}

// ---------- TypeScript (completions, hover, type errors) in a worker ----------

/** Source offset → shadow offset, inside copied text only (end inclusive, for completions). */
function toShadow(map, offset) {
  for (const [gen, len, src, verbatim] of map)
    if (verbatim && offset >= src && offset <= src + len) return gen + (offset - src);
  return undefined;
}

/** Shadow offset → source offset (glue maps to the node it was written for). */
function toSource(map, offset) {
  let best;
  for (const s of map) {
    if (s[0] > offset) break;
    best = s;
  }
  if (!best) return 0;
  const [gen, len, src, verbatim] = best;
  return verbatim && offset <= gen + len ? src + (offset - gen) : src;
}

/** Lines and columns (1-based) of an offset. */
function lineCol(text, offset) {
  let line = 1;
  let last = -1;
  for (let i = 0; i < offset && i < text.length; i++) {
    if (text.charCodeAt(i) === 10) {
      line++;
      last = i;
    }
  }
  return [line, offset - last];
}

/**
 * The project's files in a TypeScript language service (playground/types/worker.js).
 * Components go in as their shadow, `<name>.wf.ts`, which is also what TypeScript
 * looks for when it resolves `"./Name.wf"`.
 */
function createTypes(compile) {
  let worker;
  let ready = false;
  let seq = 0;
  const waiting = new Map();
  const shadows = new Map(); // .wf name → { text, code, map }

  const call = (type, args) =>
    new Promise((resolve, reject) => {
      const id = ++seq;
      waiting.set(id, { resolve, reject });
      worker.postMessage({ id, type, ...args });
    });

  const start = (async () => {
    worker = new Worker(`${BASE}ts-worker.js`, { type: "module" });
    worker.onmessage = (e) => {
      const w = waiting.get(e.data.id);
      if (!w) return;
      waiting.delete(e.data.id);
      if (e.data.error) w.reject(new Error(e.data.error));
      else w.resolve(e.data.result);
    };
    await call("init", { libsUrl: `${BASE}ts-libs.json`, env: compile.env() });
    ready = true;
  })().catch((e) => console.warn("Playground: TypeScript is not available", e));

  const pathOf = (name) => (name.endsWith(".wf") ? `/${name}.ts` : `/${name}`);

  /**
   * A component's text in the middle of an edit often does not parse (`{user.` before
   * the `}` is typed). Try it with `}` at the cursor; failing that, only its scripts.
   */
  const scriptsOnly = (text) => {
    let code = "";
    const map = [];
    for (const m of text.matchAll(/<script\b[^>]*>([\s\S]*?)<\/script>/g)) {
      const start = m.index + m[0].indexOf(">") + 1;
      map.push([code.length, m[1].length, start, 1]);
      code += `${m[1]}\n;\n`;
    }
    return { text, code: `${code}export {};\n`, map };
  };

  /** The shadow of a component's current text (`offset`: where the cursor is, for repairs). */
  const shadowOf = (name, text, offset) => {
    const cur = shadows.get(name);
    if (cur?.text === text) return cur;
    const out = compile.shadow(text);
    if (out.code !== null) {
      const next = { text, code: out.code, map: out.map };
      shadows.set(name, next);
      return next;
    }
    if (offset !== undefined) {
      const fixed = compile.shadow(`${text.slice(0, offset)}}${text.slice(offset)}`);
      // offsets up to the cursor are the same in the repaired text
      if (fixed.code !== null) return { text, code: fixed.code, map: fixed.map.filter((s) => s[2] <= offset) };
    }
    return scriptsOnly(text);
  };

  /** Sends every file (`files` is [{ name, code }]); `override`: the TypeScript for one file. */
  const sync = (files, overrideName, overrideText) => {
    for (const name of [...shadows.keys()]) if (!files.some((f) => f.name === name)) shadows.delete(name);
    const list = files.map((f) => ({
      path: pathOf(f.name),
      text: f.name === overrideName ? overrideText : f.name.endsWith(".wf") ? shadowOf(f.name, f.code).code : f.code,
    }));
    return call("update", { list });
  };

  return {
    get ready() {
      return ready;
    },
    stop() {
      worker?.terminate();
      for (const w of waiting.values()) w.reject(new Error("stopped"));
      waiting.clear();
    },
    /** Completions at a source offset: { member, entries } or null. */
    async complete(files, name, text, offset) {
      await start;
      if (!ready) return null;
      const sh = name.endsWith(".wf") ? shadowOf(name, text, offset) : null;
      await sync(files, name, sh ? sh.code : text);
      const at = sh ? toShadow(sh.map, offset) : offset;
      if (at === undefined) return null;
      return call("complete", { path: pathOf(name), at });
    },
    /** Type information at a source offset: { from, to, text, doc } or null. */
    async info(files, name, text, offset) {
      await start;
      if (!ready) return null;
      const sh = name.endsWith(".wf") ? shadowOf(name, text, offset) : null;
      await sync(files, name, sh ? sh.code : text);
      const at = sh ? toShadow(sh.map, offset) : offset;
      if (at === undefined) return null;
      const q = await call("info", { path: pathOf(name), at });
      if (!q) return null;
      const from = sh ? toSource(sh.map, q.start) : q.start;
      const to = sh
        ? Math.max(from, toSource(sh.map, Math.max(q.start, q.start + q.length - 1)) + 1)
        : q.start + q.length;
      return { from, to, text: q.text, doc: q.doc };
    },
    /** Type errors of every file, as diagnostics on the source: { [name]: [...] }. */
    async diagnostics(files) {
      await start;
      if (!ready) return {};
      await sync(files);
      const raw = await call("diagnostics", { paths: files.map((f) => pathOf(f.name)) });
      const out = {};
      for (const f of files) out[f.name] = [];
      for (const d of raw) {
        const f = files.find((x) => pathOf(x.name) === d.path);
        if (!f) continue;
        const sh = f.name.endsWith(".wf") ? shadowOf(f.name, f.code) : null;
        const a = sh ? toSource(sh.map, d.start) : d.start;
        const b = sh
          ? Math.max(a, toSource(sh.map, Math.max(d.start, d.start + d.length - 1)) + 1)
          : d.start + d.length;
        const [line, column] = lineCol(f.code, a);
        const [endLine, endColumn] = lineCol(f.code, b);
        out[f.name].push({
          severity: d.error ? "error" : "warning",
          code: `TS${d.code}`,
          message: d.message,
          line,
          column,
          endLine,
          endColumn,
        });
      }
      return out;
    },
  };
}

const loadRuntime = () => (runtimePromise ??= fetch(`${BASE}runtime.js`).then((r) => r.text()));
const loadEditor = () => {
  const url = `${BASE}editor.js`;
  editorPromise ??= import(url);
  return editorPromise;
};

// ---------- output highlighting (read-only panes) ----------

const esc = (s) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
const KEYWORDS =
  /^(let|const|var|function|return|import|from|export|default|if|else|for|while|of|in|new|true|false|null|undefined|async|await|as|typeof|class|this|throw|try|catch|module|func|param|result|local|global|memory|data|call|block|loop|br|br_if|i32|i64|f32|f64)$/;
const TOKEN =
  /(<!--[\s\S]*?(?:-->|$)|;;[^\n]*)|(\/\/[^\n]*|\/\*[\s\S]*?(?:\*\/|$))|("(?:[^"\\\n]|\\.)*"?|'(?:[^'\\\n]|\\.)*'?|`(?:[^`\\]|\\.)*`?)|(\$[A-Za-z_][\w.]*)|(\b\d[\d_.]*\b)|([A-Za-z_][\w$]*)/g;

function highlight(text) {
  let out = "";
  let last = 0;
  TOKEN.lastIndex = 0;
  for (let m = TOKEN.exec(text); m; m = TOKEN.exec(text)) {
    out += esc(text.slice(last, m.index));
    const [tok, c1, c2, str, rune, num, word] = m;
    let cls = "";
    if (c1 || c2) cls = "pg-t-comment";
    else if (str) cls = "pg-t-string";
    else if (rune) cls = "pg-t-rune";
    else if (num) cls = "pg-t-number";
    else if (word && KEYWORDS.test(word)) cls = "pg-t-keyword";
    out += cls ? `<span class="${cls}">${esc(tok)}</span>` : esc(tok);
    last = m.index + tok.length;
  }
  return out + esc(text.slice(last));
}

// ---------- preview (sandboxed iframe) ----------

const FRAME = `<!doctype html><html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width"><style>
:root{color-scheme:light dark}
html,body{margin:0}
body{font:15px/1.6 system-ui,-apple-system,"Segoe UI","Hiragino Sans","Noto Sans JP",sans-serif;padding:20px;color:#18181b;background:#fff}
body.dark{color:#e4e4e7;background:#09090b}
button{font:inherit;padding:.4em .9em;border-radius:8px;border:1px solid #d4d4d8;background:#fafafa;color:inherit;cursor:pointer}
body.dark button{border-color:#3f3f46;background:#18181b}
input,select,textarea{font:inherit;padding:.35em .6em;border-radius:8px;border:1px solid #d4d4d8;background:transparent;color:inherit}
body.dark input,body.dark select,body.dark textarea{border-color:#3f3f46}
</style></head><body><div id="app"></div><script type="module">
const send = (m) => parent.postMessage(m, "*");
const show = (a) => { try { return typeof a === "string" ? a : a instanceof Error ? String(a.stack || a) : JSON.stringify(a); } catch { return String(a); } };
for (const level of ["log", "info", "warn", "error"]) {
  const orig = console[level].bind(console);
  console[level] = (...args) => { send({ type: "console", level, text: args.map(show).join(" ") }); orig(...args); };
}
// The Playground has no server: \`fetch("/api/…")\` gets sample answers (examples such as TodoList call /api/todos).
const API = { "/api/todos": [{ id: 100, title: "Buy milk", done: false }, { id: 101, title: "Write the docs", done: true }] };
const realFetch = fetch.bind(globalThis);
globalThis.fetch = (input, init) => {
  const url = new URL(typeof input === "string" ? input : input.url, parent === window ? location.href : "https://playground.invalid/");
  if (url.origin === "https://playground.invalid" && url.pathname.startsWith("/api/")) {
    const body = API[url.pathname];
    console.info("(Playground) " + url.pathname + (body ? ": a sample answer (there is no server here)" : ": not found (there is no server here)"));
    return Promise.resolve(new Response(JSON.stringify(body ?? { message: "Not Found" }), { status: body ? 200 : 404, headers: { "content-type": "application/json" } }));
  }
  return realFetch(input, init);
};
addEventListener("error", (e) => send({ type: "error", text: String(e.message || e) }));
addEventListener("unhandledrejection", (e) => send({ type: "error", text: show(e.reason) }));
addEventListener("message", async (e) => {
  const { runtime, modules, order, entry, dark } = e.data || {};
  if (!modules) return;
  document.body.classList.toggle("dark", !!dark);
  try {
    const blob = (src) => URL.createObjectURL(new Blob([src], { type: "text/javascript" }));
    const rt = blob(runtime);
    // the runtime's parts (engine, engine-worker, heavy) are in runtime.js too; the SPA router lives inside runtime.js (as __spa): the same module, the same state
    const spa = blob("import { __spa } from " + JSON.stringify(rt) + "; export const { createRouter, lazy, route, isActive, navigate } = __spa;");
    const urls = (globalThis.__wfUrls = {});
    for (const key of order) {
      let src = modules[key];
      for (const part of ["", "/engine", "/engine-worker", "/heavy"]) src = src.replaceAll('"@wingfold/runtime' + part + '"', JSON.stringify(rt));
      src = src.replaceAll('"@wingfold/runtime/spa"', JSON.stringify(spa));
      // import("./User.wf") inside lazy(): looked up when it runs, so the order of files doesn't matter
      src = src.replace(/import\\s*\\(\\s*(["'])\\.\\/([\\w.-]+?)(\\.wf\\.ts|\\.wf|\\.ts|\\.js)\\1\\s*\\)/g, (all, q, stem) => "import(globalThis.__wfUrls[" + JSON.stringify(stem + ".js") + "])");
      src = src.replace(/(from\\s*)(["'])\\.\\/([\\w.-]+\\.js)\\2/g, (all, pre, q, k) => urls[k] ? pre + JSON.stringify(urls[k]) : all);
      urls[key] = blob(src);
    }
    const [m, $] = await Promise.all([import(urls[entry]), import(rt)]);
    $.mount(m.default, document.getElementById("app"), {});
    send({ type: "ok" });
  } catch (err) {
    send({ type: "error", text: show(err) });
  }
});
send({ type: "ready" });
</script></body></html>`;

/** Leaves first, so every import already has a URL. */
function orderModules(modules, entry) {
  const deps = {};
  for (const [key, code] of Object.entries(modules)) {
    deps[key] = [...code.matchAll(/(?:from\s*|import\s*\(\s*)["']\.\/([\w.-]+\.js)["']/g)]
      .map((m) => m[1])
      .filter((k) => k in modules);
  }
  const order = [];
  const state = {};
  const visit = (k) => {
    if (state[k] === 2) return true;
    if (state[k] === 1) return false;
    state[k] = 1;
    for (const d of deps[k] ?? []) if (!visit(d)) return false;
    state[k] = 2;
    order.push(k);
    return true;
  };
  if (!visit(entry)) return null;
  // files only reached by import("./X.wf") (lazy pages) still need a URL; a cycle among them is not fatal
  for (const k of Object.keys(modules)) visit(k);
  return order;
}

// ---------- share links ----------

async function pack(text) {
  const stream = new Blob([text]).stream().pipeThrough(new CompressionStream("deflate-raw"));
  const bytes = new Uint8Array(await new Response(stream).arrayBuffer());
  let bin = "";
  for (const b of bytes) bin += String.fromCharCode(b);
  return btoa(bin).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

async function unpack(s) {
  const bin = atob(s.replace(/-/g, "+").replace(/_/g, "/"));
  const bytes = Uint8Array.from(bin, (c) => c.charCodeAt(0));
  const stream = new Blob([bytes]).stream().pipeThrough(new DecompressionStream("deflate-raw"));
  return new Response(stream).text();
}

// ---------- the widget ----------

export function start(root, opts) {
  const lang = document.documentElement.lang?.startsWith("ja") ? "ja" : "en";
  const T = TEXT[lang];
  const q = (sel) => root.querySelector(sel);
  const qa = (sel) => [...root.querySelectorAll(sel)];
  const cleanup = [];
  const on = (el, ev, fn) => {
    el?.addEventListener(ev, fn);
    cleanup.push(() => el?.removeEventListener(ev, fn));
  };
  const multi = opts.mode === "playground";
  const storeKey = "wf:playground:files";

  // mode "example": the example's files (a demo App.wf and what it imports); otherwise one App.wf
  const initial = () =>
    opts.files?.length ? opts.files.map((f) => ({ ...f })) : [{ name: ENTRY, code: opts.code ?? "" }];
  let files = initial();
  let active = ENTRY;
  let engine = "auto";
  let timer;
  let stopped = false;
  let results = {};
  /** TypeScript errors per file (from the worker, after each compile). */
  let typeDiags = {};
  let types = null;
  const diagsOf = (name) => [...(results[name]?.diagnostics ?? []), ...(typeDiags[name] ?? [])];
  let editor;
  let lastRun = null;

  const status = q("[data-pg-status]");
  const setStatus = (text, kind = "") => {
    if (!status) return;
    status.textContent = text;
    status.dataset.kind = kind;
  };
  const entryName = () =>
    files.some((f) => f.name === ENTRY) ? ENTRY : (files.find((f) => f.name.endsWith(".wf"))?.name ?? files[0].name);
  const fileNames = () => files.map((f) => f.name);
  const fileOf = (name) => files.find((f) => f.name === name);

  // ----- tabs (outputs) -----
  const showTab = (name) => {
    for (const b of qa("[data-pg-tab]")) b.toggleAttribute("data-active", b.dataset.pgTab === name);
    for (const p of qa("[data-pg-pane]")) p.hidden = p.dataset.pgPane !== name;
  };
  for (const b of qa("[data-pg-tab]")) on(b, "click", () => showTab(b.dataset.pgTab));
  showTab("preview");

  // ----- file tabs -----
  const filesBar = q("[data-pg-files]");
  const renderFiles = () => {
    if (!filesBar) return;
    filesBar.replaceChildren();
    for (const f of files) {
      const tab = document.createElement("div");
      tab.className = "pg-file";
      tab.toggleAttribute("data-active", f.name === active);
      const errs = diagsOf(f.name).filter((d) => d.severity === "error").length;
      if (errs) tab.dataset.error = "";
      const label = document.createElement("button");
      label.type = "button";
      label.className = "pg-file-name";
      label.textContent = f.name;
      label.title = multi && f.name !== ENTRY ? `${f.name} — double-click to rename` : f.name;
      label.addEventListener("click", () => openFile(f.name));
      if (multi && f.name !== ENTRY) {
        label.addEventListener("dblclick", () => renameFile(f.name));
        const x = document.createElement("button");
        x.type = "button";
        x.className = "pg-file-close";
        x.setAttribute("aria-label", `Delete ${f.name}`);
        x.textContent = "×";
        x.addEventListener("click", () => removeFile(f.name));
        tab.append(label, x);
      } else tab.append(label);
      filesBar.append(tab);
    }
    if (multi) {
      const add = document.createElement("button");
      add.type = "button";
      add.className = "pg-file-add";
      add.setAttribute("aria-label", "New file");
      add.textContent = "+";
      add.addEventListener("click", addFile);
      filesBar.append(add);
    }
  };

  const validName = (name, except) => NAME.test(name) && !files.some((f) => f.name === name && f.name !== except);

  function addFile() {
    const n = files.filter((f) => f.name.endsWith(".wf")).length;
    const suggested = n ? `Component${n}.wf` : "Component.wf";
    const name = window.prompt(T.newFile, suggested)?.trim();
    if (!name) return;
    if (!validName(name)) return window.alert(T.badName);
    const code = name.endsWith(".wf")
      ? TEMPLATES.wf(componentName(name))
      : name.endsWith(".wf.ts")
        ? TEMPLATES.module()
        : TEMPLATES.ts();
    files.push({ name, code });
    editor.set(name, code);
    openFile(name);
    changed();
  }

  function renameFile(from) {
    const to = window.prompt(T.rename, from)?.trim();
    if (!to || to === from) return;
    if (!validName(to, from)) return window.alert(T.badName);
    fileOf(from).name = to;
    editor.rename(from, to);
    if (active === from) active = to;
    renderFiles();
    changed();
  }

  function removeFile(name) {
    if (!window.confirm(T.remove(name))) return;
    files = files.filter((f) => f.name !== name);
    editor.remove(name);
    delete results[name];
    if (active === name) openFile(entryName());
    renderFiles();
    changed();
  }

  function openFile(name) {
    active = name;
    editor.open(name, fileOf(name)?.code ?? "");
    editor.setDiagnostics(name, diagsOf(name));
    renderFiles();
    showOutputs();
  }

  // ----- preview frame -----
  const frameHost = q("[data-pg-frame]");
  const consoleList = q("[data-pg-console]");
  let frame;
  let pending = null;
  const log = (level, text) => {
    if (!consoleList) return;
    const row = document.createElement("div");
    row.className = `pg-log pg-log-${level}`;
    row.textContent = text;
    consoleList.append(row);
    consoleList.scrollTop = consoleList.scrollHeight;
  };
  const onMessage = (e) => {
    if (!frame || e.source !== frame.contentWindow) return;
    const m = e.data || {};
    if (m.type === "ready" && pending) {
      frame.contentWindow.postMessage(pending, "*");
      pending = null;
    } else if (m.type === "console") log(m.level, m.text);
    else if (m.type === "error") log("error", `${T.runtimeError}: ${m.text}`);
  };
  addEventListener("message", onMessage);
  cleanup.push(() => removeEventListener("message", onMessage));
  on(q("[data-pg-clear]"), "click", () => consoleList?.replaceChildren());
  on(q("[data-pg-reload]"), "click", () => lastRun && run(lastRun));

  const run = async (payload) => {
    lastRun = payload;
    const runtime = await loadRuntime();
    if (stopped || !frameHost) return;
    consoleList?.replaceChildren();
    frame?.remove();
    frame = document.createElement("iframe");
    frame.className = "pg-frame";
    frame.title = "Preview";
    frame.setAttribute("sandbox", "allow-scripts allow-modals allow-forms");
    // a component may focus an element when it appears (Focus.wf): allowed without a click first
    frame.setAttribute("allow", "focus-without-user-activation");
    pending = { runtime, ...payload, dark: document.documentElement.dataset.theme === "dark" };
    frame.srcdoc = FRAME;
    frameHost.append(frame);
  };

  // ----- outputs and problems -----
  const setOutput = (name, text) => {
    const el = q(`[data-pg-out="${name}"]`);
    if (el) el.innerHTML = highlight(text);
  };
  const showOutputs = () => {
    const out = results[active];
    setOutput("js", out?.code ?? "");
    setOutput("server", out?.server ?? T.noServer);
    setOutput("wat", out?.wat ?? T.noWasm);
  };

  const problems = q("[data-pg-problems]");
  const problemCount = q("[data-pg-problem-count]");
  const showProblems = () => {
    const all = files.flatMap((f) => diagsOf(f.name).map((d) => ({ ...d, file: f.name })));
    const errors = all.filter((d) => d.severity === "error").length;
    const warnings = all.filter((d) => d.severity === "warning").length;
    if (problemCount) {
      problemCount.textContent = all.length ? String(all.length) : "";
      problemCount.dataset.kind = errors ? "error" : warnings ? "warning" : "";
    }
    if (!problems) return;
    problems.replaceChildren();
    if (!all.length) {
      const p = document.createElement("p");
      p.className = "pg-empty";
      p.textContent = T.noProblems;
      problems.append(p);
      return;
    }
    for (const d of all) {
      const item = document.createElement("div");
      item.tabIndex = 0;
      item.setAttribute("role", "button");
      item.className = `pg-problem pg-problem-${d.severity}`;
      const head = document.createElement("span");
      head.className = "pg-problem-head";
      // WF codes link to the Error Reference; TypeScript's (TS2322…) have no page
      const code = document.createElement(/^WF\d/.test(d.code) ? "a" : "span");
      code.textContent = d.code;
      if (/^WF\d/.test(d.code)) code.href = `${lang === "ja" ? "/ja" : ""}/docs/errors#${d.code.toLowerCase()}`;
      code.addEventListener("click", (e) => e.stopPropagation());
      const where = document.createElement("span");
      where.textContent = ` ${multi ? `${d.file}:` : ""}${d.line}:${d.column}`;
      head.append(code, where);
      const msg = document.createElement("span");
      msg.className = "pg-problem-msg";
      msg.textContent = d.message;
      item.append(head, msg);
      if (d.help) {
        const help = document.createElement("span");
        help.className = "pg-problem-help";
        help.textContent = d.help;
        item.append(help);
      }
      const go = () => {
        if (active !== d.file) openFile(d.file);
        editor.goTo(d.line, d.column);
      };
      item.addEventListener("click", go);
      item.addEventListener("keydown", (e) => e.key === "Enter" && go());
      problems.append(item);
    }
  };

  // ----- type errors (TypeScript in a worker; never blocks the preview) -----
  let typeRun = 0;
  const checkTypes = async () => {
    if (!types) return;
    const run = ++typeRun;
    const snapshot = files.map((f) => ({ name: f.name, code: f.code }));
    let out;
    try {
      out = await types.diagnostics(snapshot);
    } catch (e) {
      console.warn(e);
      return;
    }
    // a newer edit started another check, or the files changed meanwhile
    if (stopped || run !== typeRun || snapshot.some((f) => fileOf(f.name)?.code !== f.code)) return;
    typeDiags = out;
    editor.setDiagnostics(active, diagsOf(active));
    renderFiles();
    showProblems();
  };

  // ----- compile -----
  const compileNow = async () => {
    let compile;
    try {
      compile = await loadCompiler();
    } catch (e) {
      setStatus(T.failed, "error");
      console.error(e);
      return;
    }
    if (stopped) return;
    const t = performance.now();
    results = {};
    for (const f of files) {
      try {
        const out = compile(f.name, f.code, engine);
        // WF2xx are performance notes (`wingfold check --perf`), not warnings
        out.diagnostics = (out.diagnostics ?? []).map((d) => (/^WF2/.test(d.code) ? { ...d, severity: "note" } : d));
        results[f.name] = out;
      } catch (e) {
        results[f.name] = {
          code: null,
          diagnostics: [{ severity: "error", code: "WF000", message: String(e), line: 1, column: 1 }],
        };
      }
    }
    const ms = Math.max(1, Math.round(performance.now() - t));
    typeDiags = {};
    editor.setDiagnostics(active, diagsOf(active));
    renderFiles();
    showOutputs();
    showProblems();

    const errors = files.reduce(
      (n, f) => n + (results[f.name].diagnostics ?? []).filter((d) => d.severity === "error").length,
      0,
    );
    if (errors || files.some((f) => !results[f.name].code)) {
      setStatus(T.errors(errors || 1), "error");
      showTab("problems");
      return;
    }
    const entry = entryName();
    const modules = Object.fromEntries(files.map((f) => [moduleKey(f.name), results[f.name].code]));
    const order = orderModules(modules, moduleKey(entry));
    if (!order) {
      setStatus(T.cycle, "error");
      return;
    }
    const main = results[entry];
    const label = T.engines[main.engine] ?? main.engine;
    setStatus(T.compiled(ms, main.wasmBytes ? `${label} (${(main.wasmBytes / 1024).toFixed(1)} KB)` : label), "ok");
    if (q('[data-pg-tab="problems"][data-active]')) showTab("preview");
    run({ modules, order, entry: moduleKey(entry) });
    checkTypes();
  };

  const schedule = () => {
    clearTimeout(timer);
    setStatus(T.compiling);
    timer = setTimeout(compileNow, 250);
  };

  const save = () => {
    if (!multi) return;
    try {
      localStorage.setItem(storeKey, JSON.stringify(files));
    } catch {}
  };
  const changed = () => {
    save();
    schedule();
  };

  // ----- toolbar -----
  const engineSelect = q("[data-pg-engine]");
  on(engineSelect, "change", () => {
    engine = engineSelect.value;
    compileNow();
  });

  const replaceAll = (next) => {
    for (const f of files) editor.remove(f.name);
    files = next;
    for (const f of files) editor.set(f.name, f.code);
    active = "";
    openFile(entryName());
    save();
    compileNow();
  };

  const examples = opts.examples ?? [];
  const exampleSelect = q("[data-pg-example]");
  on(exampleSelect, "change", () => {
    const ex = examples.find((e) => e.slug === exampleSelect.value);
    if (!ex) return;
    if (location.hash) history.replaceState(null, "", location.pathname);
    replaceAll(ex.files?.length ? ex.files.map((f) => ({ ...f })) : [{ name: ENTRY, code: ex.source }]);
    exampleSelect.value = "";
  });

  const share = async () => {
    const btn = q("[data-pg-share]");
    const hash =
      files.length === 1 && files[0].name === ENTRY
        ? `code=${await pack(files[0].code)}`
        : `files=${await pack(JSON.stringify(files))}`;
    const url = `${location.origin}${location.pathname}#${hash}`;
    history.replaceState(null, "", url);
    try {
      await navigator.clipboard.writeText(url);
    } catch {}
    const label = btn?.querySelector("[data-label]");
    if (label) {
      const before = label.textContent;
      label.textContent = T.copied;
      setTimeout(() => {
        label.textContent = before;
      }, 1600);
    }
  };
  on(q("[data-pg-share]"), "click", share);

  on(q("[data-pg-reset]"), "click", () => replaceAll(initial()));
  // mode "example": continue in the Playground with the files as they are now
  on(q("[data-pg-open]"), "click", async () => {
    const prefix = lang === "ja" ? "/ja" : "";
    location.href = `${prefix}/playground#files=${await pack(JSON.stringify(files))}`;
  });
  // the solution replaces App.wf; the step's other files stay as they were given
  on(
    q("[data-pg-solve]"),
    "click",
    () => opts.solution && replaceAll(initial().map((f) => (f.name === ENTRY ? { ...f, code: opts.solution } : f))),
  );
  on(q("[data-pg-new]"), "click", () => {
    if (location.hash) history.replaceState(null, "", location.pathname);
    replaceAll([{ name: ENTRY, code: opts.code ?? "" }]);
  });
  on(q("[data-pg-download]"), "click", () => {
    const f = fileOf(active) ?? files[0];
    const a = document.createElement("a");
    a.href = URL.createObjectURL(new Blob([f.code], { type: "text/plain" }));
    a.download = f.name;
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 1000);
  });

  // ----- resizable split -----
  const split = q("[data-pg-split]");
  const handle = q("[data-pg-resizer]");
  if (split && handle) {
    try {
      const saved = Number(localStorage.getItem("wf:playground:split"));
      if (saved > 20 && saved < 80) split.style.setProperty("--pg-split", `${saved}%`);
    } catch {}
    on(handle, "pointerdown", (e) => {
      e.preventDefault();
      handle.setPointerCapture(e.pointerId);
      const rect = split.getBoundingClientRect();
      const move = (ev) => {
        const pct = Math.min(78, Math.max(22, ((ev.clientX - rect.left) / rect.width) * 100));
        split.style.setProperty("--pg-split", `${pct.toFixed(1)}%`);
      };
      const up = () => {
        handle.removeEventListener("pointermove", move);
        handle.removeEventListener("pointerup", up);
        try {
          localStorage.setItem(
            "wf:playground:split",
            Number.parseFloat(split.style.getPropertyValue("--pg-split")).toString(),
          );
        } catch {}
      };
      handle.addEventListener("pointermove", move);
      handle.addEventListener("pointerup", up);
    });
  }

  // re-run the preview when the site theme changes
  const themeObserver = new MutationObserver(() => lastRun && run(lastRun));
  themeObserver.observe(document.documentElement, { attributes: true, attributeFilter: ["data-theme"] });
  cleanup.push(() => themeObserver.disconnect());

  // ----- start: share link > saved > given -----
  (async () => {
    setStatus(T.loading);
    if (multi) {
      const code = /#code=([\w-]+)/.exec(location.hash);
      const many = /#files=([\w-]+)/.exec(location.hash);
      try {
        if (many) files = JSON.parse(await unpack(many[1])).filter((f) => NAME.test(f.name));
        else if (code) files = [{ name: ENTRY, code: await unpack(code[1]) }];
        else {
          const saved = JSON.parse(localStorage.getItem(storeKey) ?? "null");
          if (Array.isArray(saved) && saved.length) files = saved.filter((f) => NAME.test(f.name));
          else {
            // the single-file Playground saved under an older key
            const old = localStorage.getItem("wf:playground");
            if (old) files = [{ name: ENTRY, code: old }];
          }
        }
      } catch {}
      if (!files.length) files = [{ name: ENTRY, code: opts.code ?? "" }];
    }
    let mod;
    try {
      mod = await loadEditor();
    } catch (e) {
      setStatus(T.failed, "error");
      console.error(e);
      return;
    }
    if (stopped) return;
    const host = q("[data-pg-editor]");
    host.replaceChildren();
    editor = mod.createEditor(host, {
      files: fileNames,
      onChange(name, text) {
        const f = fileOf(name);
        if (f) f.code = text;
        changed();
      },
      onSave: share,
      onRun: compileNow,
      types: {
        ready: () => types?.ready ?? false,
        complete: (name, text, offset) => types?.complete(files, name, text, offset) ?? null,
        info: (name, text, offset) => types?.info(files, name, text, offset) ?? null,
      },
    });
    for (const f of files) editor.set(f.name, f.code);
    active = "";
    // mode "example": the example's own file first (App.wf may be a small demo around it)
    openFile(opts.open && fileOf(opts.open) ? opts.open : entryName());
    compileNow();
    // TypeScript loads in the background (a few MB, once); type-aware completion,
    // hover and type errors start working when it is ready
    loadCompiler()
      .then((c) => {
        if (stopped) return;
        types = createTypes(c);
        checkTypes();
      })
      .catch(() => {});
  })();

  return () => {
    stopped = true;
    types?.stop();
    clearTimeout(timer);
    frame?.remove();
    editor?.destroy();
    for (const f of cleanup) f();
  };
}
