import { type Ctx, error } from "@wingfold/kit";
import { docs } from "../../../lib/content.server.ts";
import type { DocPage, PageLink } from "../../../lib/md.ts";
import { groupOf, pages } from "../../../lib/nav.ts";

export interface DocData {
  page: DocPage;
  group: string;
  prev: PageLink | null;
  next: PageLink | null;
}

export function entries() {
  return pages.map((p) => ({ slug: p.slug }));
}

export function load(ctx: Ctx): DocData {
  const locale = ctx.locale === "ja" ? "ja" : "en";
  const slug = ctx.params.slug;
  const page = docs[`${locale}:${slug}`];
  if (!page) error(404, `No page "${slug}"`);
  const i = pages.findIndex((p) => p.slug === slug);
  const link = (n: number): PageLink | null => (pages[n] ? { slug: pages[n].slug, title: pages[n][locale] } : null);
  return { page, group: groupOf(slug)?.[locale] ?? "", prev: link(i - 1), next: link(i + 1) };
}

export function title({ data }: { data: DocData }) {
  return `${data.page.title} | Wingfold`;
}

export function meta({ data }: { data: DocData }) {
  return {
    description: data.page.description,
    "og:title": `${data.page.title} | Wingfold`,
    "og:description": data.page.description,
  };
}
