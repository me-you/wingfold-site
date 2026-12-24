// Package managers and runtimes shown as tabs, and the npm → other package manager conversion.

export const PM = [
  { id: "npm", label: "npm" },
  { id: "pnpm", label: "pnpm" },
  { id: "yarn", label: "Yarn" },
  { id: "bun", label: "Bun" },
] as const;

export const RT = [
  { id: "bun", label: "Bun" },
  { id: "node", label: "Node.js" },
  { id: "deno", label: "Deno" },
  { id: "workers", label: "Workers" },
] as const;

export type Pm = (typeof PM)[number]["id"];

const RUN: Record<Pm, string> = { npm: "npm run ", pnpm: "pnpm ", yarn: "yarn ", bun: "bun run " };
// `npx @scope/pkg …` / `npx pkg@version …`: a package fetched for the run (dlx).
const DLX: Record<Pm, string> = { npm: "npx ", pnpm: "pnpm dlx ", yarn: "yarn dlx ", bun: "bunx " };
// `npx cmd …`: a command of a package the project installed (`wingfold` of @wingfold/cli).
const EXEC: Record<Pm, string> = { npm: "npx ", pnpm: "pnpm exec ", yarn: "yarn ", bun: "bunx " };
const ADD: Record<Pm, string> = { npm: "npm install ", pnpm: "pnpm add ", yarn: "yarn add ", bun: "bun add " };
const DEV: Record<Pm, string> = { npm: "-D", pnpm: "-D", yarn: "-D", bun: "-d" };
const INSTALL: Record<Pm, string> = { npm: "npm install", pnpm: "pnpm install", yarn: "yarn", bun: "bun install" };

/** One command written for npm, for another package manager. Throws on commands it does not know. */
function command(cmd: string, pm: Pm): string {
  const lead = /^\s*/.exec(cmd)?.[0] ?? "";
  const c = cmd.trim();
  if (pm === "npm" || !/^(npm|npx)\b/.test(c)) return cmd;
  const npx = /^npx (.+)$/.exec(c);
  if (npx) {
    const pkg = npx[1].split(/\s+/)[0];
    return lead + (/^@|.@/.test(pkg) ? DLX[pm] : EXEC[pm]) + npx[1];
  }
  const create = /^npm create (.+)$/.exec(c);
  if (create) return `${lead}${pm} create ${create[1]}`;
  if (/^npm (install|i|ci)$/.test(c)) return lead + INSTALL[pm];
  const add = /^npm (?:install|i) (.+)$/.exec(c);
  if (add) {
    const args = add[1].split(/\s+/);
    const dev = args.some((a) => a === "-D" || a === "--save-dev");
    const pkgs = args.filter((a) => a !== "-D" && a !== "--save-dev");
    return `${lead}${ADD[pm]}${dev ? `${DEV[pm]} ` : ""}${pkgs.join(" ")}`;
  }
  const script = /^npm run ([\w:-]+)(.*)$/.exec(c) ?? /^npm (start|test)(.*)$/.exec(c);
  if (script) return lead + RUN[pm] + script[1] + script[2];
  throw new Error(`no ${pm} form for "${c}" (write it without "sh pm", or add it to scripts/pm.ts)`);
}

/** A whole code block: each line, and each part of `a && b`, converted; `# comments` kept. */
export function toPm(code: string, pm: Pm): string {
  return code
    .split("\n")
    .map((line) => {
      const hash = line.search(/\s#\s/);
      const body = hash >= 0 ? line.slice(0, hash) : line;
      const comment = hash >= 0 ? line.slice(hash) : "";
      const converted = body
        .split("&&")
        .map((part) => {
          const trailing = /\s*$/.exec(part)?.[0] ?? "";
          return command(part.slice(0, part.length - trailing.length), pm) + trailing;
        })
        .join("&&");
      // keep `# comments` in the same column
      if (!comment) return converted;
      const code = converted.trimEnd();
      return code.padEnd(Math.max(body.length, code.length)) + comment;
    })
    .join("\n");
}
