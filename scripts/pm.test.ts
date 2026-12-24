// bun test scripts/pm.test.ts: the npm → other package manager conversion of "sh pm" blocks.
import { expect, test } from "bun:test";
import { toPm } from "./pm.ts";

const cases: [string, Record<"pnpm" | "yarn" | "bun", string>][] = [
  [
    "npx @wingfold/cli create my-app",
    {
      pnpm: "pnpm dlx @wingfold/cli create my-app",
      yarn: "yarn dlx @wingfold/cli create my-app",
      bun: "bunx @wingfold/cli create my-app",
    },
  ],
  [
    "npx wingfold build src --out dist-wf",
    {
      pnpm: "pnpm exec wingfold build src --out dist-wf",
      yarn: "yarn wingfold build src --out dist-wf",
      bun: "bunx wingfold build src --out dist-wf",
    },
  ],
  [
    "npx wrangler@4 deploy",
    { pnpm: "pnpm dlx wrangler@4 deploy", yarn: "yarn dlx wrangler@4 deploy", bun: "bunx wrangler@4 deploy" },
  ],
  [
    "npm install -D @wingfold/cli",
    { pnpm: "pnpm add -D @wingfold/cli", yarn: "yarn add -D @wingfold/cli", bun: "bun add -d @wingfold/cli" },
  ],
  ["npm install", { pnpm: "pnpm install", yarn: "yarn", bun: "bun install" }],
  ["npm run dev", { pnpm: "pnpm dev", yarn: "yarn dev", bun: "bun run dev" }],
  [
    "cd my-app && npm install",
    { pnpm: "cd my-app && pnpm install", yarn: "cd my-app && yarn", bun: "cd my-app && bun install" },
  ],
];

for (const [npm, want] of cases) {
  test(npm, () => {
    expect(toPm(npm, "npm")).toBe(npm);
    for (const pm of ["pnpm", "yarn", "bun"] as const) expect(toPm(npm, pm)).toBe(want[pm]);
  });
}

test("comments stay", () => {
  expect(toPm("npm run dev   # http://localhost:3000", "pnpm")).toBe("pnpm dev      # http://localhost:3000");
});
