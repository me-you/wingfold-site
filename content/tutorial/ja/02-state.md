---
title: リアクティブな状態
chapter: 基本
---

画面を変化させるには、値を `$state` に入れます。`$state` の変数はふつうの変数と同じように読み書きでき、値が変わると、それを使っているマークアップがすべて更新されます。

```wf
<script lang="ts">
  let count = $state(0)
</script>

<button onclick={() => count++}>
  Clicked {count} times
</button>
```

イベントはふつうの属性です。`onclick`・`oninput`・`onkeydown` などに関数を渡します。

## やってみよう

`count` を `0` に戻すボタンを、もう 1 つ足してみましょう。
