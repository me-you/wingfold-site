---
description: 同じ仕様で作ったアプリで、Wingfold をほかのフレームワークと比べた結果です。
---

`compare/` の一式で、同じ仕様のアプリを各フレームワークで書いて計測した（2 コアの VM、Chrome 158、Node 22.23、Bun 1.4。計測の一式と結果は `compare/`）。

| 観点 | Wingfold | 主な比較相手 |
|---|---|---|
| サーバーレンダリングの処理量（記事 30 件のページ、req/s） | **7,508** | SvelteKit 1,084・Nuxt 345・Next.js 162 |
| トップページで読み込む JS（brotli） | **9.4 KB** | SvelteKit 32.8・Nuxt 68.7・Next.js 116.7 KB |
| ページが操作できるまで（CPU 4 倍遅） | **279 ms** | SvelteKit 415・Nuxt 442・Next.js 852 ms |
| API（Node、GET /json・POST /echo、req/s） | 109,264・**87,125** | Hono 108,414・75,942、Elysia 106,594・59,542、Express 25,248・21,378 |
| UI の JS（brotli） | **4.5 KB** | Svelte 14.6・Solid 21.3・Vue 23.2・React 57.8 KB |
| UI の更新にかかる時間（Vanilla JS（フレームワークなし）= 1.00、9 操作の幾何平均。**小さいほど速い**） | **1.20** | Solid 1.26・Svelte 1.40・Vue 2.07・React 2.20 |

- **計測をもとに入れている最適化**：
  - キー付き一覧の並べ替え：古い順番のうち最長の増加列はそのまま残し、ほかの行だけ動かす（2 行の入れ替えで動かすのは 2 行）。全部の行が入れ替わるときは、まとめて消し、まとめて入れる
  - 自動選択：レコードの一覧を持たないコンポーネントと、JS の関数が配列を書き換えるコンポーネントは、実行時に追跡する JS にする（[出力の選び方](/docs/choosing-output)）
  - 一覧の行ごとの更新：`rows[i].label = …` はその行だけ、`rows.splice(…)` は並びだけを `{#each}` に伝える
  - 選択：`{#each}` の行の `selected === row.id` をコンパイル時に見つけ、選択が変わったら外れた行と選ばれた行だけを描き直す（Solid の `createSelector` を自動で行う形）
  - 行の作成：1 要素の行には区切り用のノードを足さない。テンプレートは一度ページに取り込んでから複製する
- 計測方法：クリックのマイクロタスクを待ってからレイアウトを強制し、DOM が更新し終わるまでを測る。0 ms のタイマーを待つ方法では、クリックの中で DOM を更新するフレームワーク（Wingfold・Vanilla JS）にだけブラウザの描画処理が入るため使っていない（その方法での結果は `compare/ui/results/ui-timer-wait.json`）
- 2026-12-22 に、フレームワークを 1 回ずつ交互に測ったもの。UI の時間は、この VM では測るたびに 10〜20% ほど変わる
- 幾何平均は「行を選ぶ」（Vanilla JS で 0.1 ms）の比が効きやすい。それを除いた 8 操作では Wingfold 1.12・Solid 1.13・Svelte 1.13
- このベンチマークの一覧コンポーネントは、JS が配列を書き換えるので、自動選択が実行時に追跡する JS を選ぶ。静的 JS・WASM を強制しても同程度（1.25・1.30）
- 機能の面で残る差：実行時の画像変換（外部の画像や式の `src`）はない
- API の行：4 コアの Linux（aarch64）の VM、Node 22.24、サーバーと oha を別々のコアに固定、3 回の中央値（2026-12-20。`compare/server/results/server-2026-12-20.json`）。ほかの行は上の 2 コアの VM での値
- 再現：`compare/ui`（`npm install && npm run build && npm run bench`）、`compare/fullstack`（各ディレクトリで `npm install` のあと `node run.mjs`）、`compare/server`（`npm install && node run.mjs`）。負荷には [oha](https://github.com/hatoo/oha) を使う（PATH に置くか、`OHA` で場所を指定。Chrome は自動で探す。`CHROME_BIN` でも指定できる）
