// The Playground editor: CodeMirror 6 with Wingfold completion, hover docs and
// compiler diagnostics. Bundled by scripts/playground.ts into
// app/static/playground/editor.js (loaded by app.js on the Playground and Tutorial pages).

import {
  autocompletion,
  closeBrackets,
  closeBracketsKeymap,
  completionKeymap,
  snippetCompletion,
} from "@codemirror/autocomplete";
import { defaultKeymap, history, historyKeymap, indentWithTab, toggleComment } from "@codemirror/commands";
import { javascript } from "@codemirror/lang-javascript";
import {
  bracketMatching,
  foldGutter,
  foldKeymap,
  HighlightStyle,
  indentOnInput,
  indentUnit,
  syntaxHighlighting,
} from "@codemirror/language";
import { lintGutter, setDiagnostics } from "@codemirror/lint";
import { highlightSelectionMatches, searchKeymap } from "@codemirror/search";
import { EditorState } from "@codemirror/state";
import {
  crosshairCursor,
  drawSelection,
  dropCursor,
  EditorView,
  highlightActiveLine,
  highlightActiveLineGutter,
  highlightSpecialChars,
  hoverTooltip,
  keymap,
  lineNumbers,
  rectangularSelection,
} from "@codemirror/view";
import { tags as t } from "@lezer/highlight";
import { svelte } from "@replit/codemirror-lang-svelte";

// ---------- theme (matches the site's code blocks: GitHub dark) ----------

const theme = EditorView.theme(
  {
    "&": { height: "100%", color: "#e6edf3", backgroundColor: "#0d1117", fontSize: "13px" },
    ".cm-scroller": {
      fontFamily: '"JetBrains Mono", ui-monospace, SFMono-Regular, "SF Mono", Menlo, Consolas, monospace',
      lineHeight: "1.65",
    },
    ".cm-content": { caretColor: "#e6edf3", padding: "12px 0" },
    ".cm-cursor, .cm-dropCursor": { borderLeftColor: "#e6edf3" },
    "&.cm-focused > .cm-scroller > .cm-selectionLayer .cm-selectionBackground, .cm-selectionBackground, .cm-content ::selection":
      { backgroundColor: "rgba(129, 140, 248, 0.32)" },
    ".cm-gutters": { backgroundColor: "#0d1117", color: "#484f58", border: "none", borderRight: "1px solid #ffffff0d" },
    ".cm-activeLineGutter": { backgroundColor: "transparent", color: "#c9d1d9" },
    ".cm-activeLine": { backgroundColor: "#ffffff08" },
    ".cm-foldPlaceholder": { backgroundColor: "#ffffff14", border: "none", color: "#8b949e" },
    ".cm-matchingBracket, &.cm-focused .cm-matchingBracket": {
      backgroundColor: "#ffffff1f",
      outline: "1px solid #ffffff33",
    },
    ".cm-selectionMatch": { backgroundColor: "#ffffff14" },
    ".cm-searchMatch": { backgroundColor: "#f2cc6033", outline: "1px solid #f2cc6066" },
    ".cm-searchMatch.cm-searchMatch-selected": { backgroundColor: "#f2cc6066" },
    ".cm-panels": { backgroundColor: "#161b22", color: "#e6edf3", borderColor: "#30363d" },
    ".cm-panels input, .cm-panels button": { fontSize: "12px" },
    ".cm-textfield": { backgroundColor: "#0d1117", border: "1px solid #30363d", borderRadius: "6px", color: "#e6edf3" },
    ".cm-button": {
      backgroundImage: "none",
      backgroundColor: "#21262d",
      border: "1px solid #30363d",
      borderRadius: "6px",
      color: "#e6edf3",
    },
    ".cm-tooltip": {
      backgroundColor: "#161b22",
      color: "#e6edf3",
      border: "1px solid #30363d",
      borderRadius: "10px",
      boxShadow: "0 12px 32px -8px rgba(0,0,0,.6)",
      overflow: "hidden",
    },
    ".cm-tooltip-autocomplete > ul": { fontFamily: "inherit", maxHeight: "16em" },
    ".cm-tooltip-autocomplete > ul > li": { padding: "3px 10px 3px 6px", lineHeight: "1.5" },
    ".cm-tooltip-autocomplete > ul > li[aria-selected]": { backgroundColor: "#6366f1", color: "#fff" },
    ".cm-completionDetail": { color: "#8b949e", fontStyle: "normal", marginLeft: "1em" },
    "li[aria-selected] .cm-completionDetail": { color: "#e0e7ff" },
    ".cm-completionMatchedText": { textDecoration: "none", color: "#a5b4fc", fontWeight: "600" },
    "li[aria-selected] .cm-completionMatchedText": { color: "#fff" },
    ".cm-completionInfo": { padding: "10px 12px", maxWidth: "26em", lineHeight: "1.55", fontSize: "12.5px" },
    ".cm-tooltip.cm-completionInfo": { backgroundColor: "#161b22" },
    ".cm-diagnostic": { padding: "8px 12px", borderLeft: "3px solid", maxWidth: "34em", lineHeight: "1.5" },
    ".cm-diagnostic-error": { borderLeftColor: "#f85149" },
    ".cm-diagnostic-warning": { borderLeftColor: "#d29922" },
    ".cm-diagnostic-info": { borderLeftColor: "#58a6ff" },
    ".cm-lintRange-error": {
      backgroundImage: "none",
      textDecoration: "underline wavy #f85149",
      textUnderlineOffset: "3px",
    },
    ".cm-lintRange-warning": {
      backgroundImage: "none",
      textDecoration: "underline wavy #d29922",
      textUnderlineOffset: "3px",
    },
    ".cm-lintRange-info": {
      backgroundImage: "none",
      textDecoration: "underline dotted #58a6ff",
      textUnderlineOffset: "3px",
    },
    ".cm-lint-marker": { width: "0.8em", height: "0.8em" },
    ".cm-gutter-lint": { width: "1.1em" },
    ".wf-doc": { padding: "10px 12px", maxWidth: "28em", fontSize: "12.5px", lineHeight: "1.55" },
    ".wf-doc code, .cm-completionInfo code, .cm-diagnostic code": {
      fontFamily: "inherit",
      backgroundColor: "#ffffff12",
      padding: "0 4px",
      borderRadius: "4px",
    },
    ".wf-doc-sig": {
      margin: "0 0 6px",
      fontFamily: "inherit",
      fontSize: "12px",
      whiteSpace: "pre-wrap",
      color: "#d2a8ff",
    },
    ".wf-doc-title": { fontWeight: "600", marginBottom: "4px", fontFamily: "ui-monospace, monospace" },
    ".wf-doc a, .cm-diagnostic a": { color: "#a5b4fc" },
    ".wf-diag-help": { color: "#8b949e", marginTop: "4px" },
  },
  { dark: true },
);

const highlight = HighlightStyle.define([
  { tag: [t.comment, t.lineComment, t.blockComment], color: "#8b949e", fontStyle: "italic" },
  { tag: [t.keyword, t.controlKeyword, t.moduleKeyword, t.operatorKeyword, t.definitionKeyword], color: "#ff7b72" },
  { tag: [t.string, t.special(t.string), t.regexp], color: "#a5d6ff" },
  { tag: [t.number, t.bool, t.null, t.atom], color: "#79c0ff" },
  { tag: [t.tagName, t.standard(t.tagName)], color: "#7ee787" },
  { tag: [t.attributeName], color: "#79c0ff" },
  { tag: [t.attributeValue], color: "#a5d6ff" },
  { tag: [t.function(t.variableName), t.function(t.propertyName)], color: "#d2a8ff" },
  { tag: [t.typeName, t.className, t.namespace], color: "#ffa657" },
  { tag: [t.definition(t.variableName)], color: "#e6edf3" },
  { tag: [t.propertyName], color: "#e6edf3" },
  { tag: [t.special(t.variableName), t.self], color: "#79c0ff" },
  { tag: [t.brace, t.bracket, t.angleBracket, t.squareBracket, t.paren], color: "#8b949e" },
  { tag: [t.operator, t.punctuation], color: "#ff7b72" },
  { tag: [t.heading], color: "#79c0ff", fontWeight: "bold" },
  { tag: t.invalid, color: "#f85149" },
]);

// ---------- Wingfold knowledge (completion and hover) ----------

const lang = () => (document.documentElement.lang?.startsWith("ja") ? "ja" : "en");
const doc = (en, ja) => () => (lang() === "ja" ? ja : en);
/** For completion info: CodeMirror wants a DOM node. */
const infoOf = (en, ja) => () => {
  const el = document.createElement("div");
  el.textContent = lang() === "ja" ? ja : en;
  return el;
};
const infoNode = (fn) => () => {
  const el = document.createElement("div");
  el.textContent = fn();
  return el;
};
const errorsUrl = (code) => `${lang() === "ja" ? "/ja" : ""}/docs/errors#${code.toLowerCase()}`;

/** [label, snippet, detail, info(en), info(ja)] */
const RUNES = [
  [
    "$state",
    "$state(${0})",
    "rune",
    "Reactive state. Read and write it like a variable; markup that uses it updates.",
    "リアクティブな状態。ふつうの変数のように読み書きでき、使っているマークアップが更新されます。",
  ],
  [
    "$state<i32>",
    "$state<i32>(${0})",
    "rune",
    "A 32-bit integer state. Typed numbers can live in WebAssembly.",
    "32 ビット整数の状態。型の付いた数値は WebAssembly 側で持てます。",
  ],
  [
    "$state<f64>",
    "$state<f64>(${0})",
    "rune",
    "A 64-bit float state (numbers are f64 unless annotated).",
    "64 ビット浮動小数点の状態（型を書かない数値は f64）。",
  ],
  [
    "$derived",
    "$derived(${0})",
    "rune",
    "A value computed from other state. Updates by itself, computed only when needed.",
    "ほかの状態から計算する値。自動で更新され、必要なときだけ計算されます。",
  ],
  [
    "$derived.heavy",
    "$derived.heavy(${0})",
    "rune",
    "An async derived value, computed in a worker when multi-threaded.",
    "非同期の派生値。マルチスレッドのときはワーカーで計算されます。",
  ],
  [
    "$effect",
    "$effect(() => {\n\t${0}\n})",
    "rune",
    "Runs after the component appears and again when what it reads changes. Return a function to clean up.",
    "表示のあとに実行され、読んだ値が変わるたびに再実行されます。後片付けは返す関数で。",
  ],
  [
    "$props",
    "let { ${name} }: { ${name}: ${string} } = $props()",
    "rune",
    "The component's props, taken by destructuring.",
    "コンポーネントの props。分割代入で受け取ります。",
  ],
  [
    "$context.set",
    '$context.set("${key}", ${value})',
    "rune",
    "Passes a value to every component below.",
    "下にあるすべてのコンポーネントに値を渡します。",
  ],
  [
    "$context.get",
    '$context.get<${unknown}>("${key}")',
    "rune",
    "Reads a value set by a component above.",
    "上のコンポーネントが渡した値を読みます。",
  ],
];

const BLOCKS = [
  [
    "#if",
    "#if ${condition}}\n\t${}\n{/if}",
    "{#if …}",
    "Shows markup only when the condition holds.",
    "条件が成り立つときだけマークアップを表示します。",
  ],
  [
    "#if … :else",
    "#if ${condition}}\n\t${}\n{:else}\n\t\n{/if}",
    "{#if}{:else}",
    "A condition with a fallback.",
    "それ以外の場合も書く条件分岐。",
  ],
  [
    "#each",
    "#each ${items} as ${item} (${item}.id)}\n\t${}\n{/each}",
    "{#each … as … (key)}",
    "Repeats markup for each item. The key lets DOM nodes be reused (WF301 without it).",
    "要素ごとにマークアップを繰り返します。キーで DOM ノードが再利用されます（ないと WF301）。",
  ],
  [
    "#each … :else",
    "#each ${items} as ${item} (${item}.id)}\n\t${}\n{:else}\n\t<p>None</p>\n{/each}",
    "{#each}{:else}",
    "A list with markup for when it is empty.",
    "空のときの表示付きのリスト。",
  ],
  [
    "#await",
    "#await ${promise}}\n\t<p>Loading…</p>\n{:then ${value}}\n\t${}\n{:catch ${error}}\n\t<p>{${error}.message}</p>\n{/await}",
    "{#await …}",
    "Shows one thing while a Promise is pending, another when it settles.",
    "Promise の待機中と完了後で表示を切り替えます。",
  ],
  [
    "#snippet",
    "#snippet ${name}(${params})}\n\t${}\n{/snippet}",
    "{#snippet …}",
    "A reusable piece of markup. Place it with {@render}.",
    "使い回せるマークアップ。{@render} で置きます。",
  ],
  [
    "@render",
    "@render ${name}(${})}",
    "{@render …}",
    "Renders a snippet (or children).",
    "スニペット（や children）を表示します。",
  ],
  [":else", ":else}", "{:else}", "The fallback part of {#if} or {#each}.", "{#if} や {#each} のそれ以外の部分。"],
  [":else if", ":else if ${condition}}", "{:else if …}", "Another case of {#if}.", "{#if} の別の場合。"],
  [":then", ":then ${value}}", "{:then …}", "The settled value of {#await}.", "{#await} の完了後の値。"],
  [":catch", ":catch ${error}}", "{:catch …}", "The error of {#await}.", "{#await} のエラー。"],
];

const DIRECTIVES = [
  [
    "bind:value",
    "bind:value={${}}",
    "Two-way binding to a $state (inputs, selects, textareas).",
    "$state との双方向バインド（input・select・textarea）。",
  ],
  [
    "bind:checked",
    "bind:checked={${}}",
    "Two-way binding of a checkbox to a $state.",
    "チェックボックスと $state の双方向バインド。",
  ],
  [
    "bind:this",
    "bind:this={${}}",
    "Puts the element itself in a $state (use it in $effect).",
    "要素そのものを $state に入れます（$effect で使います）。",
  ],
  [
    "class:",
    "class:${name}={${condition}}",
    "Turns a class on while the condition holds.",
    "条件が成り立つあいだクラスを付けます。",
  ],
  ["style", 'style="${property}: {${value}}"', "Inline style with expressions.", "式を含むインラインスタイル。"],
];

const EVENTS = [
  "onclick",
  "ondblclick",
  "oninput",
  "onchange",
  "onsubmit",
  "onkeydown",
  "onkeyup",
  "onfocus",
  "onblur",
  "onpointerdown",
  "onpointerup",
  "onpointermove",
  "onmouseenter",
  "onmouseleave",
  "onwheel",
  "onscroll",
];

const TAGS = [
  "div",
  "span",
  "p",
  "a",
  "button",
  "input",
  "label",
  "select",
  "option",
  "textarea",
  "form",
  "ul",
  "ol",
  "li",
  "h1",
  "h2",
  "h3",
  "h4",
  "section",
  "article",
  "header",
  "footer",
  "main",
  "nav",
  "img",
  "table",
  "thead",
  "tbody",
  "tr",
  "th",
  "td",
  "strong",
  "em",
  "code",
  "pre",
  "small",
  "hr",
  "br",
  "svg",
  "canvas",
  "details",
  "summary",
];
const VOID = new Set(["input", "img", "hr", "br"]);

const TS_KEYWORDS = [
  "let",
  "const",
  "function",
  "return",
  "if",
  "else",
  "for",
  "of",
  "in",
  "while",
  "async",
  "await",
  "import",
  "export",
  "interface",
  "type",
  "new",
  "true",
  "false",
  "null",
  "undefined",
];

const HOVER = new Map([
  ...RUNES.map(([l, , , en, ja]) => [l.replace(/<.*/, ""), doc(en, ja)]),
  ...BLOCKS.map(([l, , d, en, ja]) => [l.split(" ")[0], doc(`${d} — ${en}`, `${d} — ${ja}`)]),
  ...DIRECTIVES.map(([l, , en, ja]) => [l, doc(en, ja)]),
  [
    "host",
    doc(
      "<script host>: code that always runs in JS (fetch, the DOM, other libraries). No runes here (WF101).",
      "<script host>：常に JS で動くコード（fetch・DOM・ほかのライブラリ）。ルーンは使えません（WF101）。",
    ),
  ],
  [
    "i32",
    doc(
      "A 32-bit integer type. WebAssembly handles it directly.",
      "32 ビット整数の型。WebAssembly がそのまま扱えます。",
    ),
  ],
  ["f64", doc("A 64-bit float type (the default for numbers).", "64 ビット浮動小数点の型（数値の初期値）。")],
  [
    "Snippet",
    doc(
      "The type of a snippet, e.g. children: Snippet. Render it with {@render children()}.",
      "スニペットの型（例：children: Snippet）。{@render children()} で表示します。",
    ),
  ],
]);

// ---------- context ----------

function inScript(state, pos) {
  const before = state.sliceDoc(0, pos);
  const open = before.lastIndexOf("<script");
  const close = before.lastIndexOf("</script>");
  return open > close && before.indexOf(">", open) !== -1 && before.indexOf(">", open) < pos;
}

/** Inside an open tag (after `<name ` and before `>`)? Returns the tag name. */
function openTag(state, pos) {
  const from = Math.max(0, pos - 400);
  const before = state.sliceDoc(from, pos);
  const lt = before.lastIndexOf("<");
  const gt = before.lastIndexOf(">");
  if (lt <= gt) return null;
  const m = /^<([A-Za-z][\w:.-]*)\s/.exec(before.slice(lt));
  if (!m) return null;
  // not inside an attribute value / expression
  const rest = before.slice(lt + m[0].length);
  const braces = (rest.match(/\{/g) ?? []).length - (rest.match(/\}/g) ?? []).length;
  const quotes = (rest.match(/"/g) ?? []).length % 2;
  if (braces > 0 || quotes) return null;
  return m[1];
}

/** Names declared in the component's scripts (variables, functions, imports, props). */
function localNames(state) {
  const text = state.doc.toString();
  const names = new Map();
  const scripts = [...text.matchAll(/<script[^>]*>([\s\S]*?)<\/script>/g)].map((m) => m[1]);
  const src = scripts.length ? scripts.join("\n") : text;
  for (const m of src.matchAll(/\b(?:let|const|var)\s+([A-Za-z_$][\w$]*)\s*=\s*(\$\w+(?:\.\w+)?)?/g)) {
    names.set(m[1], m[2] ? m[2].replace(/^\$/, "") : "variable");
  }
  for (const m of src.matchAll(/\b(?:let|const)\s*\{([^}]*)\}\s*(?::[^=]*)?=\s*\$props/g)) {
    for (const part of m[1].split(",")) {
      const name = /^\s*([A-Za-z_$][\w$]*)/.exec(part)?.[1];
      if (name) names.set(name, "prop");
    }
  }
  for (const m of src.matchAll(/\bfunction\s+([A-Za-z_$][\w$]*)/g)) names.set(m[1], "function");
  for (const m of src.matchAll(/\bimport\s+([A-Za-z_$][\w$]*)\s+from/g)) names.set(m[1], "import");
  for (const m of src.matchAll(/\bimport\s*\{([^}]*)\}\s*from/g)) {
    for (const part of m[1].split(",")) {
      const name = /([A-Za-z_$][\w$]*)\s*$/.exec(part.trim())?.[1];
      if (name) names.set(name, "import");
    }
  }
  // {#each … as item} and {:then value} bindings
  for (const m of text.matchAll(/\{#each\s+[^}]*?\bas\s+([A-Za-z_$][\w$]*)/g)) names.set(m[1], "each item");
  for (const m of text.matchAll(/\{:then\s+([A-Za-z_$][\w$]*)/g)) names.set(m[1], "value");
  return names;
}

const typeOf = (kind) =>
  kind === "function" ? "function" : kind === "import" ? "namespace" : kind === "prop" ? "property" : "variable";

// ---------- completion ----------

function wingfoldCompletions(getFiles, currentName, typed) {
  return (ctx) => {
    const { state, pos } = ctx;
    const file = currentName();
    const isModule = !file.endsWith(".wf") || file.endsWith(".wf.ts");

    // import paths: import X from "./…
    const path = ctx.matchBefore(/from\s+["']\.\/[\w.-]*$/);
    if (path) {
      const start = path.from + path.text.lastIndexOf("/") + 1;
      return {
        from: start,
        options: getFiles()
          .filter((f) => f !== file)
          .map((f) => ({ label: f, type: "text", detail: f.endsWith(".wf") ? "component" : "module" })),
      };
    }

    const script = isModule || inScript(state, pos);
    if (script) {
      const word = ctx.matchBefore(/[$\w][\w.]*$/);
      if (!word && !ctx.explicit) return null;
      // after `obj.` TypeScript answers (members); runes like $derived.heavy stay here
      if (word?.text.includes(".") && !word.text.startsWith("$")) return null;
      const options = [];
      for (const [label, snip, detail, en, ja] of RUNES) {
        options.push(snippetCompletion(snip, { label, detail, type: "keyword", info: infoOf(en, ja), boost: 2 }));
      }
      // with TypeScript ready, it lists the names in scope (with their types)
      if (!typed())
        for (const [name, kind] of localNames(state)) options.push({ label: name, type: typeOf(kind), detail: kind });
      for (const k of TS_KEYWORDS) options.push({ label: k, type: "keyword", boost: -1 });
      // a component from another file: import it
      for (const f of getFiles().filter((f) => f.endsWith(".wf") && f !== file)) {
        const comp = f.replace(/\.wf$/, "");
        options.push({
          label: `import ${comp}`,
          type: "class",
          detail: `from "./${f}"`,
          apply: `import ${comp} from "./${f}"`,
        });
      }
      return { from: word ? word.from : pos, options, validFor: /^[$\w.]*$/ };
    }

    // {#if …} and the other blocks
    const block = ctx.matchBefore(/\{[#:@/]?[\w ]*$/);
    if (block && /^\{[#:@/]/.test(block.text)) {
      return {
        from: block.from + 1,
        options: [
          ...BLOCKS.map(([label, snip, detail, en, ja]) =>
            snippetCompletion(snip, { label, detail, type: "keyword", info: infoOf(en, ja) }),
          ),
          ...["/if}", "/each}", "/await}", "/snippet}"].map((l) => ({ label: l, type: "keyword" })),
        ],
        validFor: /^[#:@/]?[\w ]*$/,
      };
    }

    // an expression in markup: {name…
    const expr = ctx.matchBefore(/\{[^{}]*?[$\w.]*$/);
    if (expr) {
      const word = ctx.matchBefore(/[$\w][\w.]*$/);
      if (word?.text.includes(".")) return null;
      const options = typed()
        ? []
        : [...localNames(state)].map(([name, kind]) => ({ label: name, type: typeOf(kind), detail: kind }));
      if (
        /^\{\s*$/.test(expr.text) ||
        (word && expr.text.endsWith(word.text) && expr.text.length === word.text.length + 1)
      ) {
        options.push(
          ...BLOCKS.slice(0, 7).map(([label, snip, detail, en, ja]) =>
            snippetCompletion(snip, { label, detail, type: "keyword", info: infoOf(en, ja), boost: -1 }),
          ),
        );
      }
      return { from: word ? word.from : pos, options, validFor: /^[$\w.]*$/ };
    }

    // attributes inside an open tag
    const tag = openTag(state, pos);
    if (tag) {
      const word = ctx.matchBefore(/[\w:-]*$/);
      const options = [
        ...DIRECTIVES.map(([label, snip, en, ja]) =>
          snippetCompletion(snip, { label, type: "property", info: infoOf(en, ja), boost: 1 }),
        ),
        ...EVENTS.map((e) => snippetCompletion(`${e}={${"${}"}}`, { label: e, type: "function", detail: "event" })),
        snippetCompletion('class="${}"', { label: "class", type: "property" }),
        snippetCompletion('id="${}"', { label: "id", type: "property" }),
      ];
      if (tag === "input") options.push(snippetCompletion('type="${text}"', { label: "type", type: "property" }));
      if (tag === "a") options.push(snippetCompletion('href="${}"', { label: "href", type: "property" }));
      if (tag === "script")
        options.push(
          { label: 'lang="ts"', type: "property" },
          { label: "host", type: "property", info: infoNode(HOVER.get("host")) },
        );
      return { from: word ? word.from : pos, options, validFor: /^[\w:-]*$/ };
    }

    // tags and components: <…
    const lt = ctx.matchBefore(/<[A-Za-z]*$/);
    if (lt) {
      const comps = getFiles()
        .filter((f) => f.endsWith(".wf") && f !== file)
        .map((f) => f.replace(/\.wf$/, ""));
      const options = [
        ...TAGS.map((name) =>
          snippetCompletion(VOID.has(name) ? `${name} \${}/>` : `${name}>\${}</${name}>`, {
            label: name,
            type: "type",
          }),
        ),
        snippetCompletion('script lang="ts">\n\t${}\n</script>', {
          label: "script",
          type: "type",
          detail: '<script lang="ts">',
        }),
        snippetCompletion('script lang="ts" host>\n\t${}\n</script>', {
          label: "script host",
          type: "type",
          info: infoNode(HOVER.get("host")),
        }),
        snippetCompletion("style>\n\t${}\n</style>", { label: "style", type: "type", detail: "scoped" }),
        ...comps.map((c) => ({
          label: c,
          type: "class",
          detail: "component",
          boost: 3,
          apply: (view, _completion, from, to) => insertComponent(view, c, from, to),
        })),
      ];
      return { from: lt.from + 1, options, validFor: /^[A-Za-z]*$/ };
    }
    return null;
  };
}

/** Inserts <Comp /> and adds `import Comp from "./Comp.wf"` to the script when missing. */
function insertComponent(view, comp, from, to) {
  const text = view.state.doc.toString();
  const changes = [{ from, to, insert: `${comp} />` }];
  if (!new RegExp(`import\\s+${comp}\\s+from`).test(text)) {
    const m = /<script\b[^>]*>\n?/.exec(text);
    if (m) changes.push({ from: m.index + m[0].length, insert: `  import ${comp} from "./${comp}.wf"\n` });
    else changes.push({ from: 0, insert: `<script lang="ts">\n  import ${comp} from "./${comp}.wf"\n</script>\n\n` });
  }
  const set = view.state.changes(changes);
  view.dispatch({ changes: set, selection: { anchor: set.mapPos(to, 1) } });
}

// ---------- hover ----------

/** Wingfold's own words first (runes, blocks, directives); otherwise TypeScript's type information. */
function hoverFor(types, currentName) {
  return hoverTooltip(async (view, pos) => {
    const line = view.state.doc.lineAt(pos);
    const text = line.text;
    const at = pos - line.from;
    const re = /\$[\w]+(?:\.\w+)?|[#:@][a-z]+|bind:\w+|class:|\b(?:host|i32|f64|Snippet)\b/g;
    for (const m of text.matchAll(re)) {
      const start = m.index;
      const end = start + m[0].length;
      if (at < start || at > end) continue;
      const key = m[0].startsWith("class:") ? "class:" : m[0];
      const info = HOVER.get(key) ?? HOVER.get(key.replace(/^\$(\w+)\..*/, "$$$1"));
      if (!info) break;
      return {
        pos: line.from + start,
        end: line.from + end,
        above: true,
        create() {
          const dom = document.createElement("div");
          dom.className = "wf-doc";
          const title = document.createElement("div");
          title.className = "wf-doc-title";
          title.textContent = key;
          const body = document.createElement("div");
          body.textContent = info();
          dom.append(title, body);
          return { dom };
        },
      };
    }
    if (!types?.ready() || !/[\w$]/.test(view.state.sliceDoc(pos, pos + 1) || view.state.sliceDoc(pos - 1, pos)))
      return null;
    const q = await types.info(currentName(), view.state.doc.toString(), pos);
    if (!q?.text) return null;
    return {
      pos: q.from,
      end: q.to,
      above: true,
      create() {
        const dom = document.createElement("div");
        dom.className = "wf-doc";
        const sig = document.createElement("pre");
        sig.className = "wf-doc-sig";
        sig.textContent = q.text;
        dom.append(sig);
        if (q.doc) {
          const body = document.createElement("div");
          body.textContent = q.doc;
          dom.append(body);
        }
        return { dom };
      },
    };
  });
}

// ---------- TypeScript completion (types from the worker) ----------

const TS_KIND = {
  method: "method",
  function: "function",
  "local function": "function",
  property: "property",
  getter: "property",
  setter: "property",
  var: "variable",
  let: "variable",
  const: "constant",
  "local var": "variable",
  parameter: "variable",
  class: "class",
  interface: "interface",
  type: "type",
  enum: "enum",
  "enum member": "enum",
  keyword: "keyword",
  module: "namespace",
  alias: "namespace",
};

/** Names in scope and members after `.`, with their kinds, from TypeScript. */
function typeCompletions(types, currentName) {
  return async (ctx) => {
    if (!types?.ready()) return null;
    const word = ctx.matchBefore(/[\w$]*$/);
    const before = ctx.state.sliceDoc(Math.max(0, ctx.pos - 200), word ? word.from : ctx.pos);
    const member = /[\w$\])?]\??\.\s*$/.test(before);
    if (!member && !ctx.explicit && (!word || word.from === word.to)) return null;
    const res = await types.complete(currentName(), ctx.state.doc.toString(), ctx.pos);
    if (!res || ctx.aborted) return null;
    const short = (word?.text.length ?? 0) < 2;
    const options = [];
    for (const e of res.entries) {
      // outside `obj.`: names in scope; globals (sort "15") only once two letters are typed
      if (!res.member && e.sort >= "15" && (short || e.kind === "keyword")) continue;
      options.push({
        label: e.name,
        apply: e.insert,
        type: TS_KIND[e.kind] ?? "variable",
        detail: e.kind,
        boost: res.member ? 5 : e.sort < "15" ? 1 : -3,
      });
    }
    return { from: word ? word.from : ctx.pos, options, validFor: /^[\w$]*$/ };
  };
}

// ---------- diagnostics ----------

function toCm(state, d) {
  const line = (n) => state.doc.line(Math.min(Math.max(1, n), state.doc.lines));
  const l = line(d.line);
  const from = Math.min(l.from + Math.max(0, d.column - 1), l.to);
  let to = from;
  if (d.endLine) {
    const e = line(d.endLine);
    to = Math.min(e.from + Math.max(0, d.endColumn - 1), e.to);
  }
  if (to <= from) to = Math.min(l.to, from + 1);
  if (to <= from) to = from;
  return {
    from,
    to,
    severity: d.severity === "note" ? "info" : d.severity,
    message: d.message,
    renderMessage() {
      const dom = document.createElement("div");
      const head = document.createElement("div");
      // WF codes link to the Error Reference; TypeScript's (TS2322…) have no page
      const wf = /^WF\d/.test(d.code);
      const code = document.createElement(wf ? "a" : "strong");
      code.textContent = d.code;
      if (wf) {
        code.href = errorsUrl(d.code);
        code.target = "_top";
      }
      head.append(code, document.createTextNode(` ${d.message}`));
      dom.append(head);
      if (d.help) {
        const help = document.createElement("div");
        help.className = "wf-diag-help";
        help.textContent = d.help;
        dom.append(help);
      }
      return dom;
    },
  };
}

// ---------- the editor ----------

const isWf = (name) => name.endsWith(".wf");

function languageFor(name) {
  return isWf(name) ? svelte() : javascript({ typescript: true });
}

/**
 * Creates the editor in `host`.
 * opts: { files: () => string[], onChange(name, text), onSave(), onRun(),
 *         types?: { ready(), complete(name, text, offset), info(name, text, offset) } }
 */
export function createEditor(host, opts) {
  const states = new Map();
  let current = "";
  // one function for the editor's life: CodeMirror keeps completion state per source function
  const types = opts.types;
  const typed = () => types?.ready() ?? false;
  const source = wingfoldCompletions(opts.files, () => current, typed);
  const tsSource = typeCompletions(types, () => current);
  const hover = hoverFor(types, () => current);

  const extensions = (name) => [
    lineNumbers(),
    highlightActiveLineGutter(),
    highlightSpecialChars(),
    history(),
    foldGutter(),
    lintGutter(),
    drawSelection(),
    dropCursor(),
    EditorState.allowMultipleSelections.of(true),
    indentOnInput(),
    indentUnit.of("  "),
    EditorState.tabSize.of(2),
    syntaxHighlighting(highlight),
    bracketMatching(),
    closeBrackets(),
    autocompletion({ icons: true, activateOnTypingDelay: 60 }),
    EditorState.languageData.of(() => [{ autocomplete: source }, { autocomplete: tsSource }]),
    rectangularSelection(),
    crosshairCursor(),
    highlightActiveLine(),
    highlightSelectionMatches(),
    hover,
    languageFor(name),
    theme,
    keymap.of([
      {
        key: "Mod-s",
        preventDefault: true,
        run: () => {
          opts.onSave?.();
          return true;
        },
      },
      {
        key: "Mod-Enter",
        preventDefault: true,
        run: () => {
          opts.onRun?.();
          return true;
        },
      },
      { key: "Mod-/", run: toggleComment },
      ...closeBracketsKeymap,
      ...defaultKeymap,
      ...searchKeymap,
      ...historyKeymap,
      ...foldKeymap,
      ...completionKeymap,
      indentWithTab,
    ]),
    EditorView.updateListener.of((u) => {
      if (u.docChanged) opts.onChange?.(current, u.state.doc.toString());
    }),
  ];

  const view = new EditorView({ parent: host });

  const api = {
    /** Shows a file (its state is created on first use, from `text`). */
    open(name, text) {
      if (current && current !== name) states.set(current, view.state);
      current = name;
      let state = states.get(name);
      if (!state) {
        state = EditorState.create({ doc: text ?? "", extensions: extensions(name) });
        states.set(name, state);
      }
      view.setState(state);
    },
    /** Replaces a file's text (keeps undo history when it is the open file). */
    set(name, text) {
      if (name === current) {
        view.dispatch({ changes: { from: 0, to: view.state.doc.length, insert: text } });
      } else {
        states.set(name, EditorState.create({ doc: text, extensions: extensions(name) }));
      }
    },
    rename(from, to) {
      const st = from === current ? view.state : states.get(from);
      states.delete(from);
      const text = st ? st.doc.toString() : "";
      states.set(to, EditorState.create({ doc: text, extensions: extensions(to) }));
      if (current === from) {
        current = "";
        api.open(to);
      }
    },
    remove(name) {
      states.delete(name);
      if (name === current) current = "";
    },
    get current() {
      return current;
    },
    text(name = current) {
      if (name === current) return view.state.doc.toString();
      return states.get(name)?.doc.toString() ?? "";
    },
    setDiagnostics(name, diags) {
      if (name !== current) return;
      view.dispatch(
        setDiagnostics(
          view.state,
          diags.map((d) => toCm(view.state, d)),
        ),
      );
    },
    goTo(line, column) {
      const l = view.state.doc.line(Math.min(Math.max(1, line), view.state.doc.lines));
      const pos = Math.min(l.from + Math.max(0, column - 1), l.to);
      view.dispatch({ selection: { anchor: pos }, scrollIntoView: true });
      view.focus();
    },
    focus() {
      view.focus();
    },
    destroy() {
      view.destroy();
    },
  };
  return api;
}
