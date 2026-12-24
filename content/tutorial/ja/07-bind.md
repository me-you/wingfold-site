---
title: フォームの入力
chapter: ロジック
---

`bind:value` は、入力欄と `$state` を双方向につなぎます。入力すると変数が変わり、変数を変えると入力欄も変わります。

```wf
<input bind:value={name} />
```

チェックボックスには `bind:checked` を使います。使えるのは `bind:value`・`bind:checked`・`bind:this` だけで、変数は `$state` である必要があります（[WF102](/docs/errors#wf102)）。

## やってみよう

- 入力欄を `name` につなぎましょう。
- 新しい状態 `agree` につないだチェックボックスを足して、チェックされたらお礼のメッセージを表示しましょう。
