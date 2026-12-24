// Builds what the Playground and the Tutorial run in the browser:
//
//   app/static/playground/compiler.wasm   the Wingfold compiler (playground/compiler, Rust → wasm32)
//   app/static/playground/runtime.js      @wingfold/runtime as one ES module
//
// Needs Rust with the wasm32-unknown-unknown target (rustup target add wasm32-unknown-unknown).
// The compiler's crates come from crates.io, the runtime from node_modules. When cargo is
// missing, existing files are kept.

import { copyFileSync, existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { homedir } from "node:os";
import { join } from "node:path";
import { brotliCompressSync, constants, gzipSync } from "node:zlib";

const root = join(import.meta.dir, "..");
const out = join(root, "app/static/playground");
mkdirSync(out, { recursive: true });

// Nothing published may carry paths of this computer (the user name is in them):
// Rust keeps source paths in the binary (panic locations), and a bundler may
// write a module's `__dirname`. They are rewritten, then checked at the end.
const home = homedir();
const local = [root, home].filter((p) => p.length > 1);
const rustflags = [
  process.env.RUSTFLAGS ?? "",
  // the last matching prefix wins: the home folder first, then the more specific ones
  `--remap-path-prefix=${home}=~`,
  `--remap-path-prefix=${root}=wingfold-site`,
]
  .join(" ")
  .trim();
const noPaths = { __dirname: JSON.stringify("/"), __filename: JSON.stringify("/index.js") };

// ----- compiler -----
const target = process.env.PLAYGROUND_TARGET_DIR ?? join(root, "playground/compiler/target");
const cargo = Bun.which("cargo");
if (cargo) {
  const proc = Bun.spawn(
    [
      cargo,
      "build",
      "--release",
      "--target",
      "wasm32-unknown-unknown",
      "--manifest-path",
      "playground/compiler/Cargo.toml",
    ],
    {
      cwd: root,
      stdio: ["inherit", "inherit", "inherit"],
      env: { ...process.env, CARGO_TARGET_DIR: target, RUSTFLAGS: rustflags },
    },
  );
  if ((await proc.exited) !== 0) process.exit(1);
  copyFileSync(join(target, "wasm32-unknown-unknown/release/wingfold_playground.wasm"), join(out, "compiler.wasm"));
} else if (existsSync(join(out, "compiler.wasm"))) {
  console.warn("playground: cargo not found; keeping the existing compiler.wasm");
} else {
  console.warn("playground: cargo not found and no compiler.wasm; the Playground will not compile");
}

// ----- editor (CodeMirror with Wingfold completion) -----
const editor = await Bun.build({
  entrypoints: [join(root, "playground/editor/index.js")],
  target: "browser",
  format: "esm",
  minify: true,
  define: noPaths,
});
if (!editor.success) {
  for (const log of editor.logs) console.error(log);
  process.exit(1);
}
await Bun.write(join(out, "editor.js"), editor.outputs[0]);

// ----- TypeScript (completions, hover and type errors) in a worker -----
const worker = await Bun.build({
  entrypoints: [join(root, "playground/types/worker.js")],
  target: "browser",
  format: "esm",
  minify: true,
  define: noPaths,
});
if (!worker.success) {
  for (const log of worker.logs) console.error(log);
  process.exit(1);
}
await Bun.write(join(out, "ts-worker.js"), worker.outputs[0]);

// the lib .d.ts files the worker's compiler options name, and every lib they reference
const tsLib = join(root, "node_modules/typescript/lib");
const libs: Record<string, string> = {};
const addLib = (file: string) => {
  const path = `/lib/${file}`;
  if (path in libs || !existsSync(join(tsLib, file))) return;
  const text = readFileSync(join(tsLib, file), "utf8");
  libs[path] = text;
  for (const m of text.matchAll(/\/\/\/\s*<reference\s+lib="([^"]+)"/g)) addLib(`lib.${m[1].toLowerCase()}.d.ts`);
};
for (const f of ["lib.d.ts", "lib.es2023.d.ts", "lib.dom.d.ts", "lib.dom.iterable.d.ts"]) addLib(f);
writeFileSync(join(out, "ts-libs.json"), JSON.stringify(libs));

// ----- runtime -----
// @wingfold/runtime with its parts (engine, engine-worker, heavy), and the SPA router
// inside as `__spa` (the preview maps "@wingfold/runtime/spa" to it): one module, so all
// of them share the same state.
function runtimeEntry(): string {
  const file = join(root, "playground/.runtime-entry.ts");
  const parts = [
    "@wingfold/runtime",
    "@wingfold/runtime/engine",
    "@wingfold/runtime/engine-worker",
    "@wingfold/runtime/heavy",
  ];
  writeFileSync(
    file,
    `${parts.map((p) => `export * from "${p}";\n`).join("")}export * as __spa from "@wingfold/runtime/spa";\n`,
  );
  return file;
}
const built = await Bun.build({
  entrypoints: [runtimeEntry()],
  target: "browser",
  format: "esm",
  minify: true,
  define: noPaths,
});
if (!built.success) {
  for (const log of built.logs) console.error(log);
  process.exit(1);
}
await Bun.write(join(out, "runtime.js"), built.outputs[0]);

// No path of this computer in anything served (see `local` above).
for (const f of ["compiler.wasm", "editor.js", "ts-worker.js", "runtime.js"]) {
  const path = join(out, f);
  if (!existsSync(path)) continue;
  const text = readFileSync(path).toString("latin1");
  const hit = local.find((p) => text.includes(p));
  if (hit) {
    console.error(
      `playground: ${f} contains a local path (${hit}). Rebuild it (cargo clean for compiler.wasm) so the paths are rewritten.`,
    );
    process.exit(1);
  }
}

// the large files: precompressed copies, served when the browser accepts them
for (const f of ["compiler.wasm", "ts-worker.js", "ts-libs.json", "editor.js"]) {
  const path = join(out, f);
  if (!existsSync(path)) continue;
  const raw = readFileSync(path);
  writeFileSync(`${path}.br`, brotliCompressSync(raw, { params: { [constants.BROTLI_PARAM_QUALITY]: 11 } }));
  writeFileSync(`${path}.gz`, gzipSync(raw, { level: 9 }));
}

const size = (f: string) => `${(Bun.file(join(out, f)).size / 1024).toFixed(0)} KB`;
console.log(
  `playground: compiler.wasm ${existsSync(join(out, "compiler.wasm")) ? size("compiler.wasm") : "missing"}, runtime.js ${size("runtime.js")}, editor.js ${size("editor.js")}, ts-worker.js ${size("ts-worker.js")}, ts-libs.json ${size("ts-libs.json")}`,
);
