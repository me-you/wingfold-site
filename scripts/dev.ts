// Development: content data, Tailwind and the Wingfold dev server (on Bun), all watching.
//   bun run dev            # http://localhost:3000

import { existsSync, watch } from "node:fs";
import { join } from "node:path";

const root = join(import.meta.dir, "..");
const run = (cmd: string[]) => Bun.spawn(cmd, { cwd: root, stdio: ["inherit", "inherit", "inherit"] });

await run(["bun", "scripts/content.ts"]).exited;
if (!existsSync(join(root, "app/static/playground/compiler.wasm"))) await run(["bun", "scripts/playground.ts"]).exited;
await run(["bunx", "tailwindcss", "-i", "src/app.css", "-o", "app/app.css"]).exited;

const children = [
  run(["bunx", "tailwindcss", "-i", "src/app.css", "-o", "app/app.css", "--watch=always"]),
  run(["bun", "scripts/wf.ts", "kit", "dev", "app", "--runtime", "bun", ...process.argv.slice(2)]),
];

// rebuild the content data when Markdown changes
let timer: ReturnType<typeof setTimeout> | undefined;
watch(join(root, "content"), { recursive: true }, () => {
  clearTimeout(timer);
  timer = setTimeout(() => run(["bun", "scripts/content.ts"]), 150);
});

const stop = () => {
  for (const c of children) c.kill();
  process.exit(0);
};
process.on("SIGINT", stop);
process.on("SIGTERM", stop);
await Promise.race(children.map((c) => c.exited));
stop();
