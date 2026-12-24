# Wingfold Site

[English](README.md) | 日本語

[Wingfold](https://github.com/me-you/wingfold) のウェブサイトとドキュメントです。<https://www.wingfold.dev> で公開しています。
サイト自体も Wingfold Kit のアプリで、Tailwind CSS と Bun を使い、Cloudflare Workers で動きます。

## 開発

[Bun](https://bun.sh) と、Playground のコンパイラのために [Rust](https://rustup.rs) が必要です（`rustup target add wasm32-unknown-unknown`）。

```sh
bun install
bun run dev        # http://localhost:3000
```

| コマンド | 内容 |
|---|---|
| `bun run build` | サイトを `dist/` にビルドする |
| `bun run check` | Wingfold の診断と型チェック |
| `bun run test` | スクリプトのテストと、ドキュメントの検査（リンク、コード例、エラーコード、CLI のオプション、日英の構成の一致） |
| `bun run format` | コードを整形する |
| `bun run upgrade:wingfold` | 使っている Wingfold をすべて最新の公開版にそろえる |
| `bun run deploy` | ビルドして Cloudflare Workers にデプロイする |

使うのは Wingfold の公開版だけです。コマンド・Kit・ランタイムは npm、Playground のコンパイラは crates.io、
サンプルと README は同じ版のタグから取得します（`.wingfold/` に 1 度だけ clone します）。
公開前の Wingfold を試すときは、`WINGFOLD_BIN` に実行ファイル、`WINGFOLD_PATH` にソースのフォルダを指定します。

## フォルダの構成

| パス | 内容 |
|---|---|
| `content/en`・`content/ja` | ドキュメントのページ |
| `content/tutorial` | チュートリアル |
| `app/lib/nav.ts` | サイドバー（グループ、ページ、並び順） |
| `app/i18n` | 画面の文言 |
| `app/routes` | アプリのページ |
| `playground` | Playground（ブラウザで動くコンパイラ、エディタ、型の補完） |
| `scripts` | `content/` をページにするスクリプトと検査 |

## ドキュメントの書き方

日英の両方を直してから、`bun run test` を実行してください。

- ` ```sh pm `：npm のコマンドのブロック。npm・pnpm・Yarn・Bun のタブが付く
- ` ```sh rt=bun `・`rt=node`・`rt=deno`・`rt=workers`：続けて書くと、実行環境ごとのタブが付いた 1 つのブロックになる
- `> [!NOTE]`・`> [!TIP]`・`> [!WARNING]`：注意書き
- ほかのページへのリンクは `/docs/<slug>` と書く（言語の部分は自動で付く）

## ライセンス

[Apache License 2.0](LICENSE-APACHE) と [MIT License](LICENSE-MIT) のデュアルライセンスです。どちらかを選んで利用できます。

特に明示しない限り、このプロジェクトへの取り込みを意図して提出された貢献は、Apache-2.0 ライセンスの定義に従い、
追加の条件なしに上記のデュアルライセンスで提供されるものとします。
