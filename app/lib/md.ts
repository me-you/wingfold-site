// Shapes of the page data that scripts/content.ts writes and the components render.
// Wingfold has no `{@html}`, so Markdown is turned into plain data at build time
// and every element is written out by `Doc.wf`, `Inline.wf` and `Code.wf`.

/** A piece of inline text with its marks. */
export interface Run {
  k: number;
  v: string;
  code?: boolean;
  b?: boolean;
  i?: boolean;
  href?: string;
}

/** A highlighted token and its color (code blocks use a dark theme in both site themes). */
export interface Tok {
  k: number;
  v: string;
  c: string;
}

export interface Line {
  k: number;
  s: Tok[];
}

/** One tab of a code block (a plain code block has a single tab). */
export interface Tab {
  id: string;
  label: string;
  lines: Line[];
}

export interface Item {
  k: number;
  d: number;
  r: Run[];
}

export interface Cell {
  k: number;
  r: Run[];
}

export interface Row {
  k: number;
  c: Cell[];
}

export interface Block {
  k: number;
  t: "h" | "p" | "list" | "code" | "table" | "quote" | "hr";
  /** Heading depth (2–4). */
  d?: number;
  id?: string;
  r?: Run[];
  /** Ordered list. */
  o?: boolean;
  items?: Item[];
  /** Code: language label, tab group ("" | "pm" | "rt") and tabs. */
  lang?: string;
  group?: string;
  tabs?: Tab[];
  /** Code marked `live`: the Playground's `#files=` value for it. */
  play?: string;
  /** Table. */
  head?: Cell[];
  rows?: Row[];
  /** Quote: "note" | "tip" | "warning" | "". */
  kind?: string;
}

export interface TocEntry {
  k: number;
  d: number;
  id: string;
  text: string;
}

export interface PageLink {
  slug: string;
  title: string;
}

export interface DocPage {
  slug: string;
  title: string;
  description: string;
  /** The frontmatter description, shown under the title (empty when the page has none). */
  lead: string;
  blocks: Block[];
  toc: TocEntry[];
  /** True when the page is shown in English because no translation exists yet. */
  fallback: boolean;
}

export interface Example {
  slug: string;
  file: string;
  /** The .wf source, for the Playground. */
  source: string;
  /** What the Playground opens: App.wf (the example, or a small demo using it) and the files it imports. */
  files: { name: string; code: string }[];
  group: string;
  /** An app of several files kept in this site (content/examples/<name>/), not in the Wingfold repository. */
  local?: boolean;
  lines: number;
  code: Block;
}

export interface TutorialStep {
  slug: string;
  n: number;
  title: string;
  chapter: string;
  blocks: Block[];
  /** The code the step starts with, and the finished code ("" when there is none). */
  code: string;
  solution: string;
  /** Other files of the step (components App.wf imports), shown next to it. */
  files: { name: string; code: string }[];
}
