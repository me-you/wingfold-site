// Runs the `wingfold` command of @wingfold/cli (devDependencies).
// To try an unreleased Wingfold, point WINGFOLD_BIN to another binary.

import { existsSync } from "node:fs";
import { join } from "node:path";

const bin =
  process.env.WINGFOLD_BIN ??
  join(import.meta.dir, "..", "node_modules", ".bin", process.platform === "win32" ? "wingfold.exe" : "wingfold");
if (!existsSync(bin)) {
  console.error(
    process.env.WINGFOLD_BIN
      ? `wingfold: ${bin} (WINGFOLD_BIN) does not exist`
      : "wingfold: @wingfold/cli is not installed: run `bun install`",
  );
  process.exit(1);
}

// prerendering runs the built server with Bun
const proc = Bun.spawn([bin, ...process.argv.slice(2)], {
  stdio: ["inherit", "inherit", "inherit"],
  env: { ...process.env, WF_JS: process.env.WF_JS ?? "bun" },
});
process.exit(await proc.exited);
