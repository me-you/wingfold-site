// TypeScript for the Playground editor, in a Web Worker: completions, hover
// and type errors. Components arrive as their TypeScript "shadow" (made in the
// page by compiler.wasm, like `wingfold check --types` and the language
// server do); .wf.ts and .ts files arrive as they are. Positions here are in
// the TypeScript files; the page maps them to and from the .wf source.
// Bundled by scripts/playground.ts into app/static/playground/ts-worker.js.

import ts from "typescript";

const options = {
  strict: true,
  noEmit: true,
  target: ts.ScriptTarget.ES2022,
  module: ts.ModuleKind.ESNext,
  moduleResolution: ts.ModuleResolutionKind.Bundler,
  allowImportingTsExtensions: true,
  skipLibCheck: true,
  lib: ["lib.es2023.d.ts", "lib.dom.d.ts", "lib.dom.iterable.d.ts"],
  types: [],
};

/** path → { text, version } */
const files = new Map();
/** "/lib/lib.x.d.ts" → text */
let libs = new Map();

const host = {
  getScriptFileNames: () => [...files.keys()],
  getScriptVersion: (f) => String(files.get(f)?.version ?? 1),
  getScriptSnapshot(f) {
    const text = files.get(f)?.text ?? libs.get(f);
    return text === undefined ? undefined : ts.ScriptSnapshot.fromString(text);
  },
  getCurrentDirectory: () => "/",
  getCompilationSettings: () => options,
  getDefaultLibFileName: () => "/lib/lib.d.ts",
  fileExists: (f) => files.has(f) || libs.has(f),
  readFile: (f) => files.get(f)?.text ?? libs.get(f),
  directoryExists: () => true,
  getDirectories: () => [],
};

let service = null;

// The SPA router, which the preview provides: enough types for completion and checking.
const SPA_DTS = `declare module "@wingfold/runtime/spa" {
  type Comp = (props: any) => any;
  export interface RouteInfo { path: string; params: Record<string, string>; query: Record<string, string>; hash: string; pattern: string | null }
  export interface RouteContext { params: Record<string, string>; query: Record<string, string>; url: URL; signal: AbortSignal }
  export interface Lazy { readonly lazy: () => Promise<{ default: Comp }> }
  export interface Route { path: string; component?: Comp | Lazy; children?: Route[]; load?: (ctx: RouteContext) => unknown; redirect?: string | ((ctx: RouteContext) => string); title?: string | ((ctx: RouteContext & { data: any }) => string) }
  export interface Router { mount(target: Element): Router; navigate(href: string, opts?: { replace?: boolean }): Promise<void>; readonly ready: Promise<void>; destroy(): void }
  export function createRouter(opts: { routes: Route[]; layout?: Comp | Lazy; notFound?: Comp | Lazy; error?: Comp | Lazy; base?: string; mode?: "history" | "hash"; title?: string }): Router;
  export function lazy(load: () => Promise<{ default: Comp }>): Lazy;
  export function route(): RouteInfo;
  export function isActive(href: string, exact?: boolean): boolean;
  export function navigate(href: string, opts?: { replace?: boolean }): Promise<void>;
}
`;

const flatten = (m) => ts.flattenDiagnosticMessageText(m, "\n");

const handlers = {
  async init({ libsUrl, env }) {
    const res = await fetch(libsUrl);
    libs = new Map(Object.entries(await res.json()));
    files.set("/wf-env.d.ts", { text: env, version: 1 });
    files.set("/wf-spa.d.ts", { text: SPA_DTS, version: 1 });
    service = ts.createLanguageService(host, ts.createDocumentRegistry());
    return true;
  },
  /** { files: [{ path, text }] } — the whole project; missing files are removed */
  update({ list }) {
    const keep = new Set(["/wf-env.d.ts", "/wf-spa.d.ts"]);
    for (const { path, text } of list) {
      keep.add(path);
      const cur = files.get(path);
      if (!cur) files.set(path, { text, version: 1 });
      else if (cur.text !== text) files.set(path, { text, version: cur.version + 1 });
    }
    for (const p of [...files.keys()]) if (!keep.has(p)) files.delete(p);
    return true;
  },
  complete({ path, at }) {
    const list = service?.getCompletionsAtPosition(path, at, { includeCompletionsWithInsertText: true });
    if (!list) return null;
    return {
      member: list.isMemberCompletion,
      entries: list.entries
        .filter((e) => !e.name.startsWith("__wf_"))
        .slice(0, 400)
        .map((e) => ({ name: e.name, kind: e.kind, sort: e.sortText, insert: e.insertText })),
    };
  },
  info({ path, at }) {
    const q = service?.getQuickInfoAtPosition(path, at);
    if (!q) return null;
    return {
      start: q.textSpan.start,
      length: q.textSpan.length,
      text: ts.displayPartsToString(q.displayParts),
      doc: ts.displayPartsToString(q.documentation),
    };
  },
  diagnostics({ paths }) {
    if (!service) return [];
    const out = [];
    for (const path of paths) {
      if (!files.has(path)) continue;
      const all = [...service.getSyntacticDiagnostics(path), ...service.getSemanticDiagnostics(path)];
      for (const d of all) {
        if (d.start === undefined) continue;
        out.push({
          path,
          start: d.start,
          length: d.length ?? 0,
          code: d.code,
          message: flatten(d.messageText),
          error: d.category === ts.DiagnosticCategory.Error,
        });
      }
    }
    return out;
  },
};

self.onmessage = async (e) => {
  const { id, type, ...args } = e.data;
  try {
    const result = await handlers[type](args);
    self.postMessage({ id, result });
  } catch (err) {
    self.postMessage({ id, error: String(err?.stack ?? err) });
  }
};
