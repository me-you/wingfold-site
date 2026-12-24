---
description: llms.txt・llms-full.txt・エージェント用スキルで、AI アシスタントも正しく Wingfold を書けるようにします。
---

| ファイル | 読み手 | 中身 |
|---|---|---|
| `llms.txt` | 入口 | [llmstxt.org](https://llmstxt.org) の形式の目次 |
| `llms-full.txt` | Wingfold でアプリを書く AI | 守ること・コンポーネント・ルーン・テンプレート・**Svelte との違い**・Kit の全機能・間違えやすいところ・エラーのコード |
| `docs/ai/skills/wingfold-kit/`（と `docs/ai/wingfold-kit.skill`） | Claude | スキル：手順（書く → `wingfold check --json` → 直す → `wingfold kit build`）・決まり・よくある直し。参照として `llms-full.txt` の写し |
| `CONTRIBUTING.md` | Wingfold 自体を開発する人と AI | 構成・コマンド・守ること・実際に起きたはまりどころ |

- 資料が古くならないように `e2e/ai-docs.test.mjs` が確かめる：`llms-full.txt` の `check:` の例（15 ファイル）を 1 つのアプリとして組み立てて `wingfold kit build` と `wingfold check --types --json` がエラー 0、`wrong:` の例はそのコードのエラーが出る、「Svelte との違い」の表の左の書き方はすべてエラーになり直し方が付く、`llms.txt` のリンク先がある、スキルの写しが同じ
- `llms-full.txt` を直したら `node scripts/sync-ai-docs.mjs`（スキルへのコピーと `.skill` の作り直し）
