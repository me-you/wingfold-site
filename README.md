# Wingfold Site

English | [日本語](README.ja.md)

The website and documentation of [Wingfold](https://github.com/me-you/wingfold), at <https://www.wingfold.dev>.
It is itself a Wingfold Kit app, with Tailwind CSS and Bun, and runs on Cloudflare Workers.

## Development

It needs [Bun](https://bun.sh), and [Rust](https://rustup.rs) for the Playground's compiler (`rustup target add wasm32-unknown-unknown`).

```sh
bun install
bun run dev        # http://localhost:3000
```

| Command | What it does |
|---|---|
| `bun run build` | Builds the site into `dist/` |
| `bun run check` | Wingfold's diagnostics and the types |
| `bun run test` | The scripts' tests, and the checks of the documentation: links, code examples, diagnostic codes, CLI options, and the same structure in both languages |
| `bun run format` | Formats the code |
| `bun run upgrade:wingfold` | Moves every part of Wingfold to the newest release |
| `bun run deploy` | Builds and deploys to Cloudflare Workers |

The site only uses released versions of Wingfold: the command, Kit and the runtime from npm, the Playground's compiler from
crates.io, and the examples and READMEs from the repository's tag of the same version (cloned once into `.wingfold/`).
To try an unreleased Wingfold, point `WINGFOLD_BIN` to its binary and `WINGFOLD_PATH` to its checkout.

## Where things are

| Path | Contents |
|---|---|
| `content/en`, `content/ja` | The documentation pages |
| `content/tutorial` | The tutorial |
| `app/lib/nav.ts` | The sidebar: groups, pages and their order |
| `app/i18n` | The text of the UI |
| `app/routes` | The pages of the app |
| `playground` | The Playground: the compiler for the browser, the editor and the types |
| `scripts` | What turns `content/` into pages, and the checks |

## Writing the documentation

Edit both languages, then run `bun run test`.

- ` ```sh pm `: a block of npm commands, shown with npm, pnpm, Yarn and Bun tabs
- ` ```sh rt=bun `, `rt=node`, `rt=deno`, `rt=workers`: consecutive blocks become one block with a tab for each runtime
- `> [!NOTE]`, `> [!TIP]`, `> [!WARNING]`: callouts
- Link to other pages as `/docs/<slug>`; the language is added for you

## License

Licensed under either of [Apache License, Version 2.0](LICENSE-APACHE) or [MIT license](LICENSE-MIT) at your option.

Unless you explicitly state otherwise, any contribution intentionally submitted for inclusion in this project by you, as defined in the Apache-2.0 license, shall be dual licensed as above, without any additional terms or conditions.
