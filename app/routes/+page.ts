import type { Ctx } from "@wingfold/kit";
import { home } from "../lib/content.server.ts";
import type { Block } from "../lib/md.ts";

export interface Home {
  create: Block;
  component: Block;
  performance: Block[];
}

export function load(ctx: Ctx): Home {
  return home[ctx.locale === "ja" ? "ja" : "en"];
}

export function title() {
  return "Wingfold — Start small. Grow freely.";
}
