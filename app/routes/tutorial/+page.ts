import type { Ctx } from "@wingfold/kit";
import { tutorial } from "../../lib/content.server.ts";

export interface TutorialIndex {
  chapters: { name: string; steps: { slug: string; n: number; title: string }[] }[];
  first: string;
}

export function load(ctx: Ctx): TutorialIndex {
  const steps = tutorial[ctx.locale === "ja" ? "ja" : "en"];
  const chapters: TutorialIndex["chapters"] = [];
  for (const s of steps) {
    let c = chapters.find((x) => x.name === s.chapter);
    if (!c) {
      c = { name: s.chapter, steps: [] };
      chapters.push(c);
    }
    c.steps.push({ slug: s.slug, n: s.n, title: s.title });
  }
  return { chapters, first: steps[0]?.slug ?? "" };
}

export function title() {
  return "Tutorial | Wingfold";
}
