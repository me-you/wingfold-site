---
description: load の実行中に、ページが使う JS と WASM のダウンロードをブラウザに始めてもらいます。
---

`load` を待っている間に、ページが使う JS と `.wasm` のダウンロードを始めさせる。

- **HTTP/2**（Node）：環境変数 `TLS_KEY`・`TLS_CERT`（PEM のファイル）を渡すと、`node:http2` の TLS サーバーで動く（HTTP/2 を使えないクライアントには HTTP/1.1）。ブラウザが Early Hints を使うのは HTTP/2 以上だけなので、Early Hints を効かせるにはこちら
- **103 Early Hints**（Node）：`load` が非同期（Promise を返した）のページでは、待っている間に `103 Early Hints` で、ページが使うモジュール（ランタイム・ルート表・レイアウト・ページと、それらが import するコンポーネント）と `.wasm` を `Link` で知らせる。同期の `load` のページ、データだけの要求、GET 以外では送らない
- **`Link` ヘッダー**：同じ内容を HTML の応答にも付ける。Cloudflare はこれを覚えて Early Hints を送る（Workers の場合）。Bun・Deno の専用アダプター（`Bun.serve`・`Deno.serve`）は 103 を送れないので、この `Link` ヘッダーと下の `<link>` だけ
- **Bun・Deno でも 103 と HTTP/2 を使うには**：Node 用の入口 `server/node.js` をそのまま Bun・Deno で動かす（`bun server/node.js`、`deno run --allow-net --allow-read --allow-env server/node.js`）。どちらも `node:http`・`node:http2` で 103 を送れる（Bun 1.4・Deno 2.9 で確かめた）。Bun の `node:http2` はすべてのアドレス（`::`）で待ち受けられないので、TLS のときは `0.0.0.0` で待ち受ける。普段の速さが要るなら専用アダプター、Early Hints が要るなら Node 用の入口、と使い分ける
- **`<head>` の先読み**：`<link rel="modulepreload">`（同じモジュール一式。ページのコンポーネントが使うランタイムの部分 `engine.js`・`heavy.js` も含む）と `.wasm` の `<link rel="preload">`。ファイルの中から次のファイルを見つけるのを待たず、すべて同時に取りに行く。`Link` ヘッダーと 103 に載せるのは先頭の 24 個まで（長いヘッダーを断るプロキシがあるため）で、HTML にはすべて載せる
- **Chrome で Early Hints が効くことを確かめた**（HTTP/2、`load` が 400 ms かかるページ）：サーバーの記録で、ページの要求から **6〜16 ms 後**に、ページが使うモジュールと `.wasm` がすべて要求された（`load` を待っている間）。HTML が届いたあとに同じファイルを取り直すことはなかった（ハッシュ付きの名前と `immutable` のおかげで、先に取ったものがそのまま使われる）。HTTP/1.1 では、HTML が届いてから（約 320 ms 後）要求される
- 確かめるときの注意：Chrome は証明書のエラーを無視している接続では Early Hints を使わないので、自己署名の証明書は `--ignore-certificate-errors-spki-list` で信頼させた。また、DevTools の記録では「ページが使った時刻」が出るので、取りに行った時刻はサーバー側で見る
- `.wasm` の `<link rel="preload">` は HTTP/1.1 でも効く（1 往復 40 ms を再現して、届くのが 253 ms → 103 ms）
