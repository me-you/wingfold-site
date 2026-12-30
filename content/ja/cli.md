---
description: wingfold コマンドの使い方と、すべてのサブコマンド・オプションの一覧です。
---

`wingfold` コマンドは `@wingfold/cli` に入っています。短い別名の `wf` でも同じものが動きます。プロジェクトの中では `npx wingfold …`、または `package.json` のスクリプトから使います。

## よく使うコマンド

```sh
wingfold create my-app              # 新しいアプリを作る
wingfold kit dev app                # 開発サーバー（保存するとビルドし直して読み込み直す）
wingfold kit build app --out dist   # 本番用にビルドする
wingfold kit run app cleanup        # app/commands のコマンドを動かす（名前なしで一覧）
wingfold check app --types          # Wingfold の診断と TypeScript の型チェック
wingfold test                       # テストを動かす
wingfold fmt app                    # マークアップの字下げを整える
```

## コンポーネントだけをビルドする

```sh
wingfold build src --out dist               # 既定：コンポーネントごとに実行方式を自動で選ぶ
wingfold build src --out dist --static-js   # すべて静的 JS（.wasm を出さない）
wingfold build src --out dist --wasm        # WASM にできる計算はすべて WASM に
wingfold build src --out dist --dynamic-js  # 実行時に依存を追跡する JS（比べるとき・切り分け用）
wingfold build src --out dist --ssr --runtime @wingfold/runtime/server   # サーバーレンダリング用
```

## 診断と解析

```sh
wingfold build src --out dist       # 出力には、コンポーネントごとに選んだ実行方式と理由が出る
wingfold check src --explain        # 値・関数・テンプレートごとに、WASM にできるかと依存関係（解析の結果）
wingfold check src --perf           # 性能の情報（WF201〜204）も出す
wingfold check src --json           # 結果を JSON で
wingfold rs src/App.wf              # Rust のサーバーでどんな Rust になるか
wingfold parse src/App.wf           # 構文木（JSON）
wingfold ir src/App.wf              # IR（JSON）
wingfold shadow src/App.wf          # 型チェックに使う TypeScript（--json で位置の対応表も）
```

## サブコマンドとオプション

| コマンド | オプション |
|---|---|
| `wingfold create <dir>` | `--no-ai`（AI 向けのファイルを作らない）・`--db sqlite\|postgres\|mysql`・`--orm drizzle\|prisma`・`--ci github`（確認とテストをするワークフロー）・`--rust`（Rust のサーバー）・`--shuttle`・`--wingfold-path <dir>`・`--wingfold-git <url>`・`--wingfold-version <v>` |
| `wingfold kit dev <app>` | `--port 3000`・`--runtime node\|bun\|deno`・`--title <text>` |
| `wingfold kit build <app> --out <dir>` | `--title <text>`・`--no-minify`・`--no-compress`・`--no-hash`・`--adapter vercel\|netlify`・`--runtime node,bun,deno,workers` |
| `wingfold kit run <app> [<コマンド> …]` | `--runtime node\|bun\|deno`（コマンドの名前より前に書く）。名前のあとは、そのコマンドの引数。[コマンドと定期実行](/docs/commands) |
| `wingfold test [<files\|dirs…>]` | `--frontend`・`--backend`・`--name <文字列\|/正規表現/>`・`--watch`・`--workers <n>`・`--isolate`（全ファイルを別々のプロセスで）・`--reporter <名前>`・`--app <dir>`（Kit のアプリのフォルダ。既定は `app`）。[テスト](/docs/testing) |
| `wingfold build <files\|dirs…> --out <dir>` | `--runtime <spec>`・`--ssr`・`--auto`・`--static-js`・`--wasm`・`--dynamic-js`・`--wasm-load fetch\|import\|embed`・`--worker-files`（Web Worker を Blob ではなくファイルから作る。`worker-src 'self'` の環境向け。[Web Worker](/docs/workers)）・`--wat`・`--dev`（デバッグパネルと DevTools 拡張を使える） |
| `wingfold check <files\|dirs…>` | `--explain`・`--perf`・`--json`・`--types`・`--emit-dts`（`<名前>.d.wf.ts` を出力）・`--tsc <path>`・`--root <dir>` |
| `wingfold fmt <files\|dirs…>` | `--check`（確認だけ）・`--stdin`・`--indent <n>`・`--tabs` |
| `wingfold convert <files\|dirs…>` | `.vue`・`.jsx`・`.tsx` を `.wf` に。`--out <dir>`・`--json`・`--no-check` |
| `wingfold rs <file.wf>` | `--props <json>` |
| `wingfold parse` / `ir` / `shadow <file.wf>` | — |
| `wingfold --version` | — |

## 配られ方

- `@wingfold/cli` は、その環境用のビルド済みのバイナリを動かす小さな起動役です。バイナリは `@wingfold/cli-<OS>-<CPU>`（linux-x64・linux-arm64・darwin-x64・darwin-arm64・win32-x64）にあり、`optionalDependencies` なのでその環境の分だけが入ります。esbuild や Biome と同じ配り方で、Rust は要りません
- アプリのコードが読み込むのは `@wingfold/kit` と `@wingfold/runtime` です（エディタと tsc 用の型、テストの道具）
- 環境変数 `WF_BINARY` で、別の `wingfold`（自分でビルドしたものなど）を使えます

## Wingfold 自体を開発する人へ

リポジトリから動かすときは、Rust でビルドします（手順は `CONTRIBUTING.md`）。

```sh
cargo build                                    # ./target/debug/wingfold ができる
cargo test                                     # Rust のテスト
cd e2e && npm install && npm test              # jsdom・型チェック・Kit・Language Server などのテスト
cd e2e && npm run test:workers                 # workerd で --wasm-load import の出力と Kit のアプリを動かす
cd e2e && npm run bench                        # 3 つの実行方式の比較
cd e2e/bench-server && npm install && npm run bench   # Kit と Elysia・Hono・素のサーバーの比較（oha が必要）
```

ランタイムは「型を消すだけで動く TS」（erasable syntax only）で書かれているので、Node・Deno・Bun はそのまま読み込めます。
