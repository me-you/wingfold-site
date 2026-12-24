import { type Ctx, error } from "@wingfold/kit";
import { tutorial } from "../../../lib/content.server.ts";
import type { TutorialStep } from "../../../lib/md.ts";

export interface StepData {
  step: TutorialStep;
  total: number;
  prev: { slug: string; title: string } | null;
  next: { slug: string; title: string } | null;
}

export function entries() {
  return tutorial.en.map((s) => ({ step: s.slug }));
}

export function load(ctx: Ctx): StepData {
  const steps = tutorial[ctx.locale === "ja" ? "ja" : "en"];
  const i = steps.findIndex((s) => s.slug === ctx.params.step);
  if (i < 0) error(404, `No step "${ctx.params.step}"`);
  const link = (n: number) => (steps[n] ? { slug: steps[n].slug, title: steps[n].title } : null);
  return { step: steps[i], total: steps.length, prev: link(i - 1), next: link(i + 1) };
}

export function title({ data }: { data: StepData }) {
  return `${data.step.title} | Tutorial | Wingfold`;
}
