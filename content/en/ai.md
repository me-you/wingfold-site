---
description: llms.txt, llms-full.txt and an agent skill, so AI assistants write Wingfold the right way.
---

| File | Audience | Contents |
|---|---|---|
| `llms.txt` | entry point | a table of contents in the [llmstxt.org](https://llmstxt.org) format |
| `llms-full.txt` | AI writing apps with Wingfold | rules, components, runes, templates, **differences from Svelte**, all of Kit, common mistakes, error codes |
| `docs/ai/skills/wingfold-kit/` (and `docs/ai/wingfold-kit.skill`) | agents | a skill: the steps (write → `wingfold check --json` → fix → `wingfold kit build`), rules and common fixes, with a copy of `llms-full.txt` as its reference |
| `CONTRIBUTING.md` | people and AI developing Wingfold itself | layout, commands, conventions, pitfalls that actually happened |

- `e2e/ai-docs.test.mjs` keeps the documents honest: the `check:` examples of `llms-full.txt` (15 files) are assembled into one app and pass `wingfold kit build` and `wingfold check --types --json` with 0 errors; each `wrong:` example produces its error; everything in the left column of the "Differences from Svelte" table is an error with a fix; the links in `llms.txt` exist; the skill's copy is identical
- After editing `llms-full.txt`, run `node scripts/sync-ai-docs.mjs` (copies it into the skill and rebuilds the `.skill`)
