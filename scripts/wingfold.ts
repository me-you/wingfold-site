// The released Wingfold this site is built with. The command, Kit and the runtime come
// from npm and the Playground's compiler from crates.io; what is in neither (the examples,
// the READMEs, the diagnostic codes) comes from the repository, at the tag of the installed
// version: cloned once into .wingfold/v<version>.
//
// To try an unreleased Wingfold, point WINGFOLD_PATH to a checkout (and WINGFOLD_BIN to its
// binary, see wf.ts).

import { existsSync, readFileSync, renameSync, rmSync } from "node:fs";
import { join } from "node:path";

const root = join(import.meta.dir, "..");
const REPOSITORY = "https://github.com/me-you/wingfold.git";

/** The version of an installed @wingfold package. */
export function installed(name: string): string {
  const file = join(root, "node_modules/@wingfold", name, "package.json");
  if (!existsSync(file)) {
    console.error(`@wingfold/${name} is not installed: run \`bun install\``);
    process.exit(1);
  }
  return JSON.parse(readFileSync(file, "utf8")).version;
}

/** The folder of the Wingfold repository, at the installed version. */
export function wingfoldSource(): string {
  if (process.env.WINGFOLD_PATH) return process.env.WINGFOLD_PATH;
  const version = installed("cli");
  const dir = join(root, ".wingfold", `v${version}`);
  if (existsSync(dir)) return dir;
  console.log(`wingfold: getting the sources of v${version} (once)…`);
  // Under another name first: a clone that stops halfway is not taken for a whole one.
  const tmp = `${dir}.tmp`;
  rmSync(tmp, { recursive: true, force: true });
  const git = Bun.spawnSync(
    [
      "git",
      "-c",
      "advice.detachedHead=false",
      "clone",
      "--quiet",
      "--depth",
      "1",
      "--branch",
      `v${version}`,
      REPOSITORY,
      tmp,
    ],
    {
      stdio: ["ignore", "inherit", "inherit"],
    },
  );
  if (git.exitCode !== 0) {
    console.error(`wingfold: could not get v${version} from ${REPOSITORY}`);
    process.exit(1);
  }
  renameSync(tmp, dir);
  return dir;
}
