---
description: +page.ts や +layout.ts から、外部スクリプトと JSON-LD の構造化データを <head> に入れられます。
---

`+page.ts`・`+layout.ts` から `scripts()` と `jsonld()` を出すと、`<head>` に入る。

```ts
// 検索エンジン向けの構造化データ → <script type="application/ld+json">
export function jsonld({ data }) {
  return { "@context": "https://schema.org", "@type": "Person", identifier: data.id, name: data.name };
}

// 外部のスクリプト → <script src="…" async>
export function scripts() {
  return [{ src: "https://cdn.example.com/profile-card.js", async: true }];
}
```

- 順序はレイアウト（外側から）→ ページ。`jsonld()` は 1 つのオブジェクトでも配列でもよく、全部を並べる
- `scripts()` の属性は `true` なら名前だけ（`async`）、`false` なら出さない。同じ `src` は 1 回だけ（レイアウトとページの両方にあっても）
- JSON-LD の中の `</script>` などは、ページデータと同じくエスケープする
- **ページ間の移動**：ルーターは JSON-LD を新しいページのものに入れ替え、外部スクリプトは**まだ読み込んでいないものだけ足す**（一度動いたスクリプトはタグを消しても元に戻らないので、消さない）
