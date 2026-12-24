//! A tiny C-ABI wrapper around `wingfold_js` for the browser (no wasm-bindgen).
//!
//! JS side (app/static/playground/app.js):
//!   const p = alloc(n); write UTF-8 at p; const r = compile_file(src, srcLen, name, nameLen, engine, ssr);
//!   the result is a pointer and a length packed in a u64 (BigInt), the bytes are JSON;
//!   free inputs and the result with dealloc(ptr, len).

use serde_json::{json, Value};
use wingfold_ir::{Diagnostic, Severity};
use wingfold_js::{compile_component, compile_component_ssr, compile_module, Engine, JsOptions, JsOutput, WasmLoad};

#[no_mangle]
pub extern "C" fn alloc(len: usize) -> *mut u8 {
    let mut v = Vec::<u8>::with_capacity(len.max(1));
    let p = v.as_mut_ptr();
    std::mem::forget(v);
    p
}

/// # Safety
/// `ptr` and `len` must come from `alloc` or a compile result.
#[no_mangle]
pub unsafe extern "C" fn dealloc(ptr: *mut u8, len: usize) {
    drop(Vec::from_raw_parts(ptr, 0, len.max(1)));
}

/// Compiles one component named `App` (kept for older callers).
///
/// # Safety
/// `src` must point to `len` bytes.
#[no_mangle]
pub unsafe extern "C" fn compile(src: *const u8, len: usize, engine: u32, ssr: u32) -> u64 {
    let source = String::from_utf8_lossy(std::slice::from_raw_parts(src, len));
    pack(run("App.wf", &source, engine, ssr == 1))
}

/// Compiles one file of the Playground: `Name.wf` (a component), `name.wf.ts` or `name.ts` (a module).
/// `engine`: 0 auto, 1 static JS, 2 WASM, 3 dynamic JS. `ssr`: 1 adds the server output of components.
///
/// # Safety
/// `src` and `name` must point to `len` and `name_len` bytes.
#[no_mangle]
pub unsafe extern "C" fn compile_file(
    src: *const u8,
    len: usize,
    name: *const u8,
    name_len: usize,
    engine: u32,
    ssr: u32,
) -> u64 {
    let source = String::from_utf8_lossy(std::slice::from_raw_parts(src, len));
    let name = String::from_utf8_lossy(std::slice::from_raw_parts(name, name_len));
    pack(run(&name, &source, engine, ssr == 1))
}

/// The TypeScript "shadow" of a component (what `wingfold check --types` checks) and its
/// position map in UTF-16 units: `[shadow offset, length, source offset, 1 if copied verbatim]`.
/// `{ "code": null }` when the markup does not parse.
///
/// # Safety
/// `src` must point to `len` bytes.
#[no_mangle]
pub unsafe extern "C" fn shadow(src: *const u8, len: usize) -> u64 {
    let source = String::from_utf8_lossy(std::slice::from_raw_parts(src, len));
    let v = match wingfold_syntax::parse(&source) {
        Ok(doc) => {
            let sh = wingfold_types::shadow(&source, &doc);
            json!({ "code": sh.code, "map": sh.map_utf16(&source) })
        }
        Err(_) => json!({ "code": Value::Null, "map": Value::Null }),
    };
    pack(v)
}

/// The ambient declarations shadows and `.wf.ts` modules are checked against (wf-env.d.ts).
#[no_mangle]
pub extern "C" fn env_dts() -> u64 {
    let out = wingfold_types::ENV_DTS.as_bytes().to_vec().into_boxed_slice();
    let n = out.len();
    ((Box::into_raw(out) as *mut u8 as u64) << 32) | n as u64
}

fn pack(v: Value) -> u64 {
    let out = v.to_string().into_bytes().into_boxed_slice();
    let n = out.len();
    let p = Box::into_raw(out) as *mut u8;
    ((p as u64) << 32) | n as u64
}

/// `Card.wf` → `Card`; anything else becomes a valid identifier.
fn component_name(file: &str) -> String {
    let stem = file.trim_end_matches(".wf");
    let mut s: String = stem.chars().map(|c| if c.is_ascii_alphanumeric() || c == '_' { c } else { '_' }).collect();
    if !s.chars().next().is_some_and(|c| c.is_ascii_alphabetic() || c == '_') {
        s.insert_str(0, "C_");
    }
    s
}

fn run(file: &str, source: &str, engine: u32, ssr: bool) -> Value {
    let engine = match engine {
        1 => Engine::StaticJs,
        2 => Engine::Wasm,
        3 => Engine::Js,
        _ => Engine::Auto,
    };
    // worker_files: the preview has no files to serve, so `$derived.heavy` workers come from Blobs
    let opts = JsOptions { runtime: "@wingfold/runtime".into(), engine, wasm_load: WasmLoad::Embed, ..Default::default() };

    if !file.ends_with(".wf") {
        // .wf.ts / .ts: a module (runes in .wf.ts work too)
        let out = compile_module(source, file, &opts);
        let diagnostics: Vec<Value> = out.diagnostics.iter().map(|d| diag(source, d)).collect();
        return json!({
            "kind": "module",
            "code": out.code,
            "server": Value::Null,
            "engine": format!("{:?}", out.engine),
            "wat": Value::Null,
            "wasmBytes": Value::Null,
            "diagnostics": diagnostics,
        });
    }

    let name = component_name(file);
    let out: JsOutput = compile_component(source, &name, &opts);
    let server = if ssr { compile_component_ssr(source, &name, &opts).code } else { None };
    // WF201–WF204: performance notes ("this runs in JS, not in the engine").
    let perf_note = |d: &Diagnostic| matches!(d.code, "WF201" | "WF202" | "WF203" | "WF204");
    let mut diagnostics: Vec<Value> = out.diagnostics.iter().map(|d| diag(source, d)).collect();
    // No engine in the output (a few values, or nothing an engine can hold): the component
    // runs as JS with run-time tracking, whatever was asked for.
    let engine_used = if out.code.is_some() && out.wasm.is_none() { Engine::Js } else { out.engine };
    if engine_used == Engine::Js {
        // They say nothing about a component that has no engine.
        diagnostics = out.diagnostics.iter().filter(|d| !perf_note(d)).map(|d| diag(source, d)).collect();
    } else if diagnostics.is_empty() {
        // They come from the IR (`wingfold check --perf`).
        diagnostics = wingfold_ir::build(source, &name).diagnostics.iter().map(|d| diag(source, d)).collect();
    }
    let wasm = out.wasm.as_ref().filter(|_| out.engine == Engine::Wasm);
    json!({
        "kind": "component",
        "code": out.code,
        "server": server,
        "engine": format!("{:?}", engine_used),
        "reason": out.dynamic_reason,
        "wat": wasm.map(|p| p.wat.clone()),
        "wasmBytes": wasm.map(|p| p.bytes.len()),
        "diagnostics": diagnostics,
    })
}

fn diag(source: &str, d: &Diagnostic) -> Value {
    let start = (d.span.start as usize).min(source.len());
    let end = (d.span.end as usize).clamp(start, source.len());
    let (line, column) = position(source, start);
    let (end_line, end_column) = position(source, end);
    json!({
        "severity": match d.severity { Severity::Error => "error", Severity::Warning => "warning" },
        "code": d.code,
        "message": d.message,
        "help": d.help,
        "line": line,
        "column": column,
        "endLine": end_line,
        "endColumn": end_column,
    })
}

/// 1-based line and column (in UTF-16 units, as the editor counts them).
fn position(source: &str, byte: usize) -> (usize, usize) {
    let mut byte = byte;
    while !source.is_char_boundary(byte) {
        byte -= 1;
    }
    let before = &source[..byte];
    let line = before.matches('\n').count() + 1;
    let col = before.rsplit('\n').next().unwrap_or("").encode_utf16().count() + 1;
    (line, col)
}
