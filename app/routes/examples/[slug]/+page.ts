import { type Ctx, error } from "@wingfold/kit";
import { examples } from "../../../lib/content.server.ts";
import type { Example } from "../../../lib/md.ts";

export interface ExampleData {
  example: Example;
  others: { slug: string; file: string }[];
}

export function entries() {
  return examples.map((e) => ({ slug: e.slug }));
}

export function load(ctx: Ctx): ExampleData {
  const example = examples.find((e) => e.slug === ctx.params.slug);
  if (!example) error(404, `No example "${ctx.params.slug}"`);
  const others = examples
    .filter((e) => e.group === example.group && e.slug !== example.slug)
    .map((e) => ({ slug: e.slug, file: e.file }));
  return { example, others };
}

export function title({ data }: { data: ExampleData }) {
  return `${data.example.file} | Examples | Wingfold`;
}
