---
description: VS Code や LSP に対応したエディタで、.wf ファイルの診断・補完・整形を使う方法です。
---

## エディタ支援（Language Server と VS Code 拡張）

`packages/lsp` の Language Server が、`.wf` を開いたエディタに次の機能を出す（LSP なので VS Code 以外のエディタでも使える）。

- **エラー表示**：Wingfold 自身の警告（WF…）と TypeScript のエラーを、`.wf` の該当箇所に。保存していない編集中の内容にも追従する
- **ホバー**：テンプレートの式・スクリプトの変数や関数の型（`onclick={(e) => …}` の `e` は `PointerEvent` などの DOM の型）
- **補完**：テンプレートの式の中でも、打っている途中（`{title.` の時点で `toUpperCase` など）
- **定義へ移動**：別の `.wf`（`<Card>` から Card.wf へ）、`.ts` のファイル（`data.title` から `+page.ts` の interface のフィールドへ）
- **参照の検索**：ワークスペースのすべての `.wf` と `.ts` から（開いていないファイルも）
- **名前の変更**：変数・関数・props・interface のフィールドなどを、`.wf` と `.ts` をまたいで変更する
  - props の名前を変えると、そのコンポーネントを使っている側の属性（`<Greeting name=…>` の `name`）も変わる。分割代入の省略形は、ローカル変数の名前を残して `{ who: name }` の形にする（TypeScript と同じ）
  - マークアップの上では名前の変更はできない（`prepareRename` が何も返さない）
- **CSS**（`<style>` の中）：プロパティと値の補完、ホバー、未知のプロパティなどのチェック。セレクターで `.` を打つと、テンプレートで使っているクラス名（`class="…"` の固定の部分と `class:名前`）を候補に出す
- **クラス名の補完**（マークアップの `class="…"` の中）：`<style>` で定義しているクラス名を候補に出す
- **使う側の属性から**：`<Greeting name={…}>` の `name` の上でも、ホバー（props の型）・定義へ移動（コンポーネントの props の型へ）・参照の検索・名前の変更ができる。名前の変更は、コンポーネントの中から変えたときと同じ結果になる
- **`<style>` のクラスと使っている場所**：セレクターのクラスから参照の検索で、マークアップの `class="…"` と `class:名前` の場所へ。マークアップのクラスから定義へ移動で、そのクラスのセレクターへ。クラス名の変更もできる（CSS はコンポーネントごとなので、同じファイルの中だけで完結する）。`class:loud` のように変数名を兼ねた省略形は、`class:strong={loud}` に書き換えて同じ変数を読み続けるようにする
- **整形**：マークアップは `wingfold fmt`（下）で字下げを整え、`<script>` は TypeScript の整形機能で、`<style>` は CSS の言語サービスの整形機能で整える。`<script>`・`<style>` は書かれていた字下げに合わせる（エディタがタブを指定したときは 1 段 = タブ 1 つ）。構文エラーがあるときはマークアップに触れない
- **ファイル名の変更・移動**：`.wf` の名前を変えたり別のフォルダーへ動かしたりすると（フォルダーごとでも）、それを読み込んでいる `import`（`.wf` の `<script>` と `.ts`）を書き換える。動かしたコンポーネント自身の相対 import も、新しい場所から見た道筋に直す。引用符・`.ts` を省いた書き方・`/index` の省略は元のまま。`.ts` の名前を変えたときは、それを読み込む `.wf` だけを直す（`.ts` どうしは VS Code の TypeScript が直すので、同じ所を二重に書き換えない）。LSP の `workspace/willRenameFiles` で、名前が変わる前に書き換えを返す

## マークアップの整形（`wingfold fmt`）

```sh
wingfold fmt src           # src 以下の .wf を整形して上書き
wingfold fmt --check src   # 整形が要るファイルを表示（あれば終了コード 1。CI 向け）
wingfold fmt --indent 4 src  # 字下げを 4 つの空白で（既定は 2）。--tabs ならタブ
wingfold fmt --stdin < A.wf  # 標準入力を整形して標準出力へ（エディタ用）
```

構文木から各行の深さを決めて、**行頭の字下げだけ**を直す（行をつなげたり分けたりはしない）。なので、整形の前後で意味は変わらない。

- 要素の子と、`{#if}`・`{#each}`・`{#await}`・`{#snippet}` の中身は 1 段深く。`{:else}`・`{:then}`・`{/if}` などは開いた行にそろえる
- 1 行に 1 つずつ書いた属性は 1 段深く、`>`・`/>` だけの行はタグにそろえる
- 複数行の式（`onclick={() => { … }}`）は、1 行目が動いた分だけ全体を動かす（中の相対的な字下げはそのまま）
- 触らないもの：`<script>`・`<style>`（エディタが TypeScript・CSS として整形する）、`<pre>`・`<textarea>`（空白が内容）、複数行にわたる引用符の属性値
- 行末の空白を消し、2 行以上続く空行は 1 行に、ファイルの最後は改行 1 つに
- リポジトリの `.wf` 33 個で、マークアップの字下げをすべて消してから整形すると元と 1 文字も違わずに戻ることを確かめた

しくみ：

- 型チェックと同じ「影のファイル」を使う。編集のたびに `wingfold shadow --json --stdin` で、影のファイル・位置の対応表・Wingfold の警告をまとめて受け取る（位置はエディタと TypeScript が使う UTF-16 単位）
- TypeScript の言語サービスを、影のファイルをメモリ上で `X.wf.ts` として見せて動かす。`import X from "./X.wf"` は TypeScript の通常の探し方でそれを見つけるので、コンポーネントと普通の `.ts` が 1 つのプロジェクトになる。開いていない `.wf` も、import されたときにディスクから影を作る
- エディタ上の位置を影のファイルの位置に写して問い合わせ、答えを `.wf` の位置に戻す。テンプレートの補完のために、式の末尾ちょうどの位置も対応させている
- 言語サービスには TypeScript 5.9 の API を使う（TypeScript 7 には JS から呼ぶ API がまだないため）。`wingfold check --types` は 7 でも 5.9 でも動く
- 参照の検索・名前の変更では、ルート以下の `.wf`（`node_modules`・`dist`・`target` と `.` で始まるフォルダは除く）の影をディスクから作り、`.ts` と合わせて 1 つのプロジェクトにする
- 使う側の属性は影のファイルに写されないが、props のオブジェクトのキー `"name"` として、その属性に対応付けた位置に書かれている。属性の上での問い合わせは、そのキーに送る
- 名前の変更は、**`.wf` 上でその位置の文字が元の名前と一致する場所だけ**を書き換える。Wingfold が生成した部分（使う側の props のオブジェクト、export 用にもう 1 度書いた props の型）を位置だけで書き換えることはない。使う側の属性は、生成した `"name"` がその属性の位置に対応していて、そこの文字が `name` なので書き換わる
- props の型は影のファイルに 2 回出る（変数用と export 用）ので、TypeScript には別々の型に見える。同じ元の位置から写した場所を「双子」として、そこからも検索をやり直し、結果をまとめる（同じ位置の重複は除く）
- CSS は vscode-css-languageservice を使う。`<style>` の外を空白に置き換えた文書を作るので、位置はそのまま `.wf` の位置になる

VS Code 拡張：

- **入れ方**：VS Code の拡張機能ビュー（macOS は ⇧⌘X、Windows・Linux は Ctrl+Shift+X）で「Wingfold」を検索してインストールする。コマンドなら `code --install-extension wingfold.wingfold-vscode`
- 別に要るのは `wingfold` コマンドだけ（PATH にないときは設定の `wingfold.path`）。Language Server は拡張の中に入っていて、VS Code に組み込みの Node.js で動く（Node.js を入れる必要はない）

できること：

- `.wf` を言語として登録し、色分けする（マークアップは HTML、`<script>` と `{…}`・`{#if …}` などの中は TypeScript、`<style>` は CSS、`{#if}`・`{:else}`・`{/each}` などはキーワード、大文字で始まるタグはコンポーネント）
- Language Server を起動する。既定では **VS Code に組み込みの Node.js** で動かす（設定：`wingfold.path`・`wingfold.nodePath`・`wingfold.serverPath`）

ほかのエディタ（Neovim・Helix など）：`npm install -g @wingfold/lsp` で `wingfold-lsp` コマンドが入る（Node.js 20 以降と `wingfold` コマンドが要る）。VS Code 拡張の中のものと同じサーバーで、通信は標準入出力。設定の例は [@wingfold/lsp の README](https://github.com/me-you/wingfold/tree/main/packages/lsp)
