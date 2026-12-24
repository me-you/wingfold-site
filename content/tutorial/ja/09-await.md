---
title: データを待つ
chapter: 副作用
---

`{#await}` は、Promise が終わるまではある内容を、終わったら別の内容を表示します。

```wf
{#await result}
  <p>Loading…</p>
{:then text}
  <p>{text}</p>
{:catch e}
  <p>{e.message}</p>
{/await}
```

`result` が新しい Promise に変わると、古い Promise の結果は、遅れて届いても無視されます。

**問題** タブを開いてみましょう。注記 [WF202](/docs/errors#wf202) と [WF204](/docs/errors#wf204) は、`wait` が `Promise` と `setTimeout` を使うので JS で動く、と説明しています。注記はエラーではなく、コードがどこで動くかを教えてくれるものです。

## やってみよう

`{#await}` で、読み込み中の表示、テキスト、エラーを出し分けましょう。
