import { examples } from "../../lib/content.server.ts";

export interface ExampleCard {
  slug: string;
  file: string;
  group: string;
  lines: number;
  preview: { k: number; v: string }[];
}

export interface ExamplesData {
  groups: { id: string; items: ExampleCard[] }[];
}

const ORDER = ["basics", "lists", "apps", "more"];

export function load(): ExamplesData {
  const groups = ORDER.map((id) => ({
    id,
    items: examples
      .filter((e) => e.group === id)
      .map((e) => ({
        slug: e.slug,
        file: e.file,
        group: e.group,
        lines: e.lines,
        // first lines of the code, as plain text, for the card
        preview: (e.code.tabs?.[0]?.lines ?? []).slice(0, 6).map((l) => ({ k: l.k, v: l.s.map((s) => s.v).join("") })),
      })),
  })).filter((g) => g.items.length);
  return { groups };
}

export function title() {
  return "Examples | Wingfold";
}
