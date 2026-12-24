---
description: Wingfold Kit で最初のアプリを作り、動かし、本番用にビルドするまでの手順です。
---

[Kit](/docs/kit) を使って、最初の Web アプリを作ります。Rust や WebAssembly の知識は要りません（`@wingfold/cli` はその環境用のビルド済みのコマンドを入れるので、Rust もインストール不要です）。いまあるページやアプリにコンポーネントを足すなら、[アプリに組み込む](/docs/setup)から始めてください。

## 1. プロジェクトを作る

```sh pm
npx @wingfold/cli create my-app
cd my-app
npm install
```

ページ・コンポーネント・API・テスト・設定がそろった小さなアプリができます（中身は[プロジェクトの構成](/docs/project-structure)）。

## 2. 開発サーバーを起動する

```sh pm
npm run dev
```

ブラウザで `http://localhost:3000` を開きます。

## 3. ページを足す

`app/routes/hello/+page.wf` を作り、次の内容を書きます。

```wf
<script lang="ts">
  let count = $state(0)
  let doubled = $derived(count * 2)
</script>

<h1>Hello, Wingfold!</h1>

<button onclick={() => count++}>
  クリック回数: {count}
</button>

<p>2 倍の値: {doubled}</p>
```

`http://localhost:3000/hello` を開きます。保存するたびに、ブラウザに変更が反映されます。

- `$state` は、変わると画面に反映される状態を作ります
- `$derived` は、ほかの状態から計算する値です
- `onclick` には、クリックされたときに動く関数を渡します
- フォルダの構成がそのまま URL になります（`routes/hello/+page.wf` → `/hello`）

## 4. チェックとテスト

```sh pm
npm run check
npm test
```

`check` は Wingfold の構文と TypeScript の型を、`test` は `tests/` のテストを確かめます。

## 5. 本番用にビルドする

```sh pm
npm run build
npm start
```

`npm start` は Node.js でサーバーを起動します。npm・pnpm・Yarn・Bun のどれで依存関係を入れても同じです。Bun で動かすなら、開発は `wingfold kit dev app --runtime bun`、本番は `bun dist/server/bun.js` を使います。使わないランタイムの分を出力したくなければ、`app/wf.json` の `"runtimes"` で絞れます（[ランタイム](/docs/runtimes)）。

## 次に読むページ

- [コンポーネント](/docs/components)：`.wf` ファイルの書き方
- [Kit の概要](/docs/kit)：ルート・`load`・API
- [レイアウトと画面遷移](/docs/routing)：レイアウトとページの移動
- [データベース](/docs/database)：`wingfold create my-app --db sqlite` などで、データベース付きのアプリを作る
- [デプロイ先](/docs/deploying)：Cloudflare Workers・Vercel・Netlify などに置く
