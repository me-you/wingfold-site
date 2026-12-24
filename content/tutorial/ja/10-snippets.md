---
title: スニペット
chapter: 組み立て
---

**スニペット**は、コンポーネントの中で使い回せるマークアップです。`{#snippet}` で作り、`{@render}` で置きます。

```wf
{#snippet card(name, role)}
  <div class="card">
    <strong>{name}</strong>
    <span>{role}</span>
  </div>
{/snippet}

{@render card("Ada", "Engineer")}
```

コンポーネントが子要素を受け取るときも、スニペットを使います。`children: Snippet` を受け取り、`{@render children()}` で表示します。

## やってみよう

カードのマークアップを `card` スニペットにして、一人ずつ表示しましょう。最後に自分のカードも 1 枚足してみましょう。
