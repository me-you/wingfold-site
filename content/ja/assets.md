---
description: ハッシュ付きのファイル名、静的ファイル、圧縮、ページごとの CSS、画像の最適化を、すべて wingfold kit build が行います。
---

## ファイル名のハッシュと長期キャッシュ

クライアント用のファイルはすべて、内容のハッシュを付けた名前で出す（`+page.js` → `+page.3f9c0a1b2d.js`、`page.wasm` → `page.ce8eec6035.wasm`）。

- 内容が同じなら同じ名前、変わったら別の名前になるので、ブラウザや CDN に **1 年間・`immutable`** でキャッシュさせられる。Node・Bun・Deno のアダプターは `/_wf/` のハッシュ付きファイルに `Cache-Control: public, max-age=31536000, immutable` を付け、Workers 用には同じ指定の `client/_headers` を出す
- ハッシュは、そのファイルが参照するファイルの**新しい名前を書き込んだ後の**内容から作る。下のコンポーネントやランタイムが変われば、それを読み込むファイルの名前も順に変わる（古い名前のまま新しい中身を読むことがない）
- 参照は、ほかのクライアント用ファイルを指す文字列（`"/_wf/…"`、`"./…"`、`"../…"`）を書き換える。import、`new URL("./x.wasm", import.meta.url)`、ルート表のモジュールの一覧、サーバー側の `app.js` のモジュールの一覧・先読み・開始用スクリプトが対象。互いに読み込み合うモジュール（循環）は、自分の内容だけで名前を付ける
- 同じソースからは同じ名前になる（ビルドを 2 回して確かめている）。元の名前と新しい名前の対応は `dist/manifest.json` に出す
- ハッシュは FNV-1a（64 ビットのうち 40 ビット）。キャッシュの区別のためで、改ざんの検出には使わない

## 静的ファイル（`app/static`）

`app/static/` に置いたファイルは、そのままのパスで配信される（`app/static/favicon.svg` → `/favicon.svg`）。

- `dist/client/` にコピーされる。Node・Bun・Deno は、どのルートにも合わないパスでまずファイルを探し（`/x` → `x`・`x.html`・`x/index.html`）、なければ 404 のページ
- `.` で始まる名前、`_wf`・`_headers`・`_redirects`、ディレクトリの外に出るパスは配信しない

## 圧縮（minify と brotli / gzip）

`wingfold kit build` は、クライアントのファイルを小さくして出す（`--no-minify`・`--no-compress` で止められる）。

- **minify**：クライアントの `.js` をすべて oxc で圧縮する（不要な空白・名前の短縮・定数の畳み込み。export の名前とプロパティ名はそのまま）。ハッシュの前に行うので、名前は圧縮後の内容から付く
- **アプリが使うランタイムだけ**：共通の `runtime/index.js` に入るのは、アプリのどれかのモジュールが import する関数だけ。それまで使っていなかった機能（`bind:value` の `<select>` など）を初めて使うとこのファイルが変わるので、ブラウザはデプロイのあとに取り直す。`--no-hash`・`--no-minify` では全部が入る
- **brotli と gzip の事前圧縮**：`dist/client` の `.js`・`.wasm`・`.html`・`.json`・`.css`・`.svg` などの横に、`.br`（brotli 最高圧縮）と `.gz`（gzip 最高圧縮）を書く。小さすぎて得にならないファイルは書かない
- Node・Bun・Deno は、`Accept-Encoding` に `br`（なければ `gzip`）があれば圧縮済みのファイルを `Content-Encoding` 付きで返す（`Vary: Accept-Encoding`）。リクエストのたびに圧縮しないので CPU を使わない
- Workers では Cloudflare が自分で圧縮するので、`.br`・`.gz` は `.assetsignore` でアップロードから外す
- サンプルのアプリで、トップページを開くのに要る JS（ルーターを含むランタイム・ルート表・レイアウト・ページ・コンポーネントの 5 つ）は **61.1 KB → minify で 31.5 KB → brotli で 10.0 KB**（gzip なら 11.1 KB）。クライアントの JS 全体は 72.7 KB が brotli で 27.5 KB
- ビルドの時間：サンプルのアプリ全体（事前レンダリング 3 ページ・圧縮込み）で 0.29 秒（リリースビルド）。圧縮を止めると 0.12 秒

## CSS（ページ別の分割・未使用ルールの削除・クラス名の短縮）

`wingfold kit build` は、アプリの CSS をまとめて最適化する。対象は `app/app.css`（自分で書いた CSS、Tailwind が出力した CSS、Bootstrap など）と、各コンポーネントの `<style>`（スコープ付き）。処理は Rust の `wingfold_css`（[Lightning CSS](https://lightningcss.dev/) を使う）。

- **3 段に分ける**：
  - そのページで使うルールを `<head>` に `<style data-wf-css>` で埋め込む（brotli で 14 KB 以内なら。最初の往復で届くので、CSS を待たずに描ける）
  - 2 ページ以上で使うルールは共通ファイル `/_wf/css/app.<hash>.css`
  - そのページだけのルールはページ別ファイル `/_wf/css/p<n>.<hash>.css`
  - ページ別ファイルは共通ファイルのあとに読まれる。そのため、同じページのあとのルールが上書きしうるページ専用のルール（`text-brand-700` のあとに同じプロパティを指定する `dark:text-white` があるなど）は、共通ファイルの元の位置に残す。こうして、同じページの中での上書きの順番は保つ（ページをまたぐ順番が変わりうる場合は、下の「注意」）
  - 埋め込んだページでは、この 2 つを `<link rel="prefetch">` で先に取っておく。埋め込みに収まらないページは `<link rel="stylesheet">` で読む
- **ページの移動**：ルーターが移動先の CSS ファイルを足し、読み込み終わってから画面を切り替える（CSS のない一瞬が出ない）。最初の移動で、埋め込んだ `<style>` は外す（同じルールがファイルにあるので、残すと順番が変わる）
- **未使用ルールの削除**：そのアプリのどのページも出せないクラスを要るセレクターは、セレクター単位で消す。「出せる」とみなすもの：
  - マークアップの `class="…"`・`class="a {b}"`・`class:x`・`class={…}` の中の文字列
  - スクリプトや式の中の文字列にある単語（`const c = ok ? "btn-success" : "btn-primary"` も残る）
  - ページのコンポーネントはレイアウト・エラーページ・`import` した `.wf` までたどる
- **minify**：Lightning CSS の構造の最適化（ルールの結合・短い書き方・不要な接頭辞の削除）。`/*! … */` のライセンス表記は共通ファイルに 1 回だけ残す
- **対象ブラウザ**：既定はここ 5 年ほど（Chrome 90・Firefox 88・Safari 14）。CSS が Tailwind v4 のものなら、Tailwind v4 自体が要る Chrome 111・Firefox 128・Safari 16.4 にする（古いブラウザ向けに書き換えても意味がなく、大きくなるだけなので）
- **事前圧縮**：CSS ファイルも `.br`・`.gz` を横に書き、ハッシュ付きの名前で長期キャッシュする

設定は `app/wf.json`（なくてもよい）：

```json
{
  "css": {
    "mode": "safe",
    "safelist": ["show", "bg-*"],
    "keep": ["js-hook"],
    "presets": ["bootstrap"],
    "inline": 14336,
    "targets": { "chrome": 111, "firefox": 128, "safari": "16.4" }
  }
}
```

- `mode`：`"safe"`（既定。クラス名は変えない）か `"aggressive"`
  - aggressive ではクラス名を短くする（よく使うものから `a`・`b`…）。CSS とマークアップ（サーバー・クライアントの両方の出力）を同じように書き換えるので、ハイドレーションは崩れない
  - コンポーネントのスコープ用のクラス（`wf-1a2b3c`）も短くする
  - コードの文字列に出てくる名前（`classList.add("open")` など）、`keep`・`safelist` にある名前は変えない
- `safelist`：実行時に付くクラス。末尾の `*` は前方一致（`bg-${color}` のように組み立てるクラスはここに書く）。どのページでも消さない
- `keep`：名前を変えないクラス（使っていなければ消す）
- `presets`：`"bootstrap"` で、Bootstrap の JS が付け外しするクラス（`show`・`fade`・`collapsing`・`modal-open` など）を safelist に入れる
- `inline`：埋め込みの上限（brotli 後のバイト数）
- CSS-in-JS は対象外

Tailwind で使うとき：Tailwind CLI などで `app/app.css` に出力してから `wingfold kit build` する（`@source "./routes/**/*.wf";` などで `.wf` を読ませる）。

サイズ（ページで使う CSS。brotli は最高圧縮）：

| | 元 | Wingfold（safe） | Wingfold（aggressive） |
|---|---|---|---|
| Bootstrap 5.3（3 ページの小さなアプリ） | bootstrap.min.css 232 KB（brotli 22.8 KB） | 28.1 KB（**5.4 KB**、埋め込み） | 27.9 KB（5.3 KB） |
| Tailwind v4.3（同じアプリ） | `--minify` 6.0 KB（brotli 1.75 KB） | 5.5 KB（1.63 KB、埋め込み） | 5.4 KB（1.60 KB） |

Tailwind は使うクラスだけを出力するので、削減の幅は小さい。それでも 1 ページ目は CSS のリクエストなしで描ける。

注意：ルールをファイルに分けると、同じ詳細度のルールどうしの順番が元と変わることがある（共通ファイルのあとにページ別ファイルが来る）。順番に頼った上書きがあるときは、`safelist` で共通側に寄せるか、詳細度で書き分ける。

## 画像の最適化

`.wf` の `<img src="/photo.jpg">` で、`src` が `app/static` の JPEG・PNG・WebP を指すものは、`wingfold kit build` が次のようにする（要素は `<img>` のまま。CSS や DOM の形は変わらない）。

```html
<img src="/_wf/img/photo-960.<hash>.webp"
     srcset="/_wf/img/photo-640.<hash>.webp 640w, … /_wf/img/photo-1920.<hash>.webp 1920w"
     sizes="100vw" width="2400" height="1600" loading="lazy" decoding="async" alt="…">
```

- 幅：640・960・1280・1920 px のうち元の幅より小さいものと、元の幅（1920 まで）。`width="320"` を書いた画像は 320 と 640（2 倍の画面用）で、`sizes="320px"`
- `width`・`height` を書いていなければ元の大きさを入れる（読み込み中に配置がずれない）。CSS では `max-width: 100%; height: auto` を
- `loading="lazy" decoding="async"` を足す（`loading` か `fetchpriority` を書いた画像は lazy にしない。最初に見える大きな画像は `fetchpriority="high"` を）
- AVIF：同じ幅の AVIF も作り、Node・Bun・Deno はブラウザが受け取れるとき（`Accept: image/avif`）に WebP の URL で AVIF を返す（`Vary: Accept`）。Workers は WebP だけ
- ファイル名は中身から付くので長期キャッシュ（`immutable`）
- 変換した画像は `app/` の隣の `.wf-cache/img` に残し、次のビルドではそこから使う（`.gitignore` に `.wf-cache/` を）。変換の時間は 1,600 px の写真 1 枚・5 幅で数秒。`wingfold kit dev` では変換しない
- Intel・AMD の CPU で Cargo から入れるとき：`cargo install wingfold_cli` は追加のツールなしで入る。AVIF への変換は npm のバイナリの 1.1〜1.6 倍の時間がかかる（できるファイルは同じ）。[nasm](https://nasm.us) を入れて `cargo install wingfold_cli --features avif-asm` とすれば同じ速さになる。Rust サーバーでは `Cargo.toml` で同じ機能を有効にする：`wingfold_build = { version = "0.1", features = ["avif-asm"] }`。ARM（Apple シリコンなど）は何もしなくても速い。長くなるのはビルドだけで、ページの表示速度は変わらない
- 対象外：`src` が式のもの（`src={url}`）、外部の URL、`srcset` を自分で書いたもの、SVG・GIF

設定は `app/wf.json`：

```json
{ "images": { "widths": [640, 960, 1280, 1920], "quality": 78, "avif": true } }
```

`"images": false` で止められる。サンプルの写真（1,600×1,000 の JPEG 97 KB）は、1,600 px の WebP で 22 KB、AVIF で 11 KB、スマートフォン向けの 640 px の WebP で 8 KB。
