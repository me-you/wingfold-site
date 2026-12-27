// The docs sidebar: groups, pages and their titles in each language.
// The order here is the reading order (it also decides "Previous" and "Next").

export type Locale = "en" | "ja";

export interface NavPage {
  slug: string;
  en: string;
  ja: string;
}

export interface NavGroup {
  id: string;
  en: string;
  ja: string;
  pages: NavPage[];
}

export const nav: NavGroup[] = [
  {
    id: "start",
    en: "Getting Started",
    ja: "はじめに",
    pages: [
      { slug: "introduction", en: "Introduction", ja: "Wingfold とは" },
      { slug: "features", en: "Features", ja: "機能一覧" },
      { slug: "quick-start", en: "Quick Start", ja: "クイックスタート" },
      { slug: "project-structure", en: "Project Structure", ja: "プロジェクトの構成" },
      { slug: "editor-support", en: "Editor Support", ja: "エディタの設定" },
    ],
  },
  {
    id: "essentials",
    en: "Essentials",
    ja: "基本",
    pages: [
      { slug: "components", en: "Components", ja: "コンポーネント" },
      { slug: "compiler", en: "How the Compiler Works", ja: "コンパイラの仕組み" },
      { slug: "type-checking", en: "Type Checking", ja: "型チェック" },
    ],
  },
  {
    id: "standalone",
    en: "Adding to Your App",
    ja: "アプリに組み込む",
    pages: [
      { slug: "setup", en: "Setup", ja: "導入" },
      { slug: "bundlers", en: "Bundlers & Plain Pages", ja: "バンドラーと素のページ" },
      { slug: "using-from-js", en: "Using from JavaScript", ja: "JavaScript から使う" },
      { slug: "spa-router", en: "SPA Router", ja: "SPA ルーター" },
      { slug: "server-rendering", en: "Server Rendering", ja: "サーバーレンダリング" },
    ],
  },
  {
    id: "output",
    en: "Output",
    ja: "出力",
    pages: [
      { slug: "choosing-output", en: "Choosing the Output", ja: "出力の選び方" },
      { slug: "js-output", en: "JS Output", ja: "JS 出力" },
      { slug: "wasm-output", en: "WASM Output", ja: "WASM 出力" },
      { slug: "workers", en: "Web Workers", ja: "Web Worker" },
    ],
  },
  {
    id: "kit",
    en: "Kit",
    ja: "Kit",
    pages: [
      { slug: "kit", en: "Overview", ja: "概要" },
      { slug: "routing", en: "Layouts & Navigation", ja: "レイアウトと画面遷移" },
      { slug: "rendering", en: "Rendering & Hydration", ja: "レンダリングとハイドレーション" },
      { slug: "streaming", en: "Streaming", ja: "ストリーミング" },
      { slug: "form-actions", en: "Form Actions", ja: "フォーム送信" },
      { slug: "typed-client", en: "Typed Client", ja: "型付きクライアント" },
      { slug: "validation", en: "Validation", ja: "入力の検証" },
      { slug: "middleware", en: "Hooks & Middleware", ja: "フックとミドルウェア" },
      { slug: "cookies-headers", en: "Cookies & Headers", ja: "Cookie とヘッダー" },
      { slug: "sessions", en: "Sessions & Auth", ja: "セッションと認証" },
      { slug: "env", en: "Environment Variables", ja: "環境変数" },
      { slug: "database", en: "Databases", ja: "データベース" },
      { slug: "commands", en: "Commands & Schedules", ja: "コマンドと定期実行" },
      { slug: "i18n", en: "i18n", ja: "多言語対応" },
      { slug: "websocket", en: "WebSocket", ja: "WebSocket" },
      { slug: "errors-redirects", en: "Errors & Redirects", ja: "エラーとリダイレクト" },
      { slug: "security", en: "Security", ja: "セキュリティ" },
      { slug: "testing", en: "Testing", ja: "テスト" },
      { slug: "openapi", en: "OpenAPI", ja: "OpenAPI" },
      { slug: "dev-server", en: "Dev Server & DevTools", ja: "開発サーバーと DevTools" },
    ],
  },
  {
    id: "performance",
    en: "Performance",
    ja: "パフォーマンス",
    pages: [
      { slug: "prerendering", en: "Prerendering", ja: "事前レンダリング" },
      { slug: "page-caching", en: "Page Caching", ja: "ページのキャッシュ" },
      { slug: "assets", en: "Assets, CSS & Images", ja: "ファイル・CSS・画像" },
      { slug: "early-hints", en: "Early Hints", ja: "Early Hints" },
      { slug: "head", en: "Scripts & JSON-LD", ja: "script と JSON-LD" },
      { slug: "performance", en: "Benchmarks", ja: "計測結果" },
    ],
  },
  {
    id: "deploy",
    en: "Deployment",
    ja: "デプロイ",
    pages: [
      { slug: "runtimes", en: "Runtimes", ja: "ランタイム" },
      { slug: "deploying", en: "Deploying", ja: "デプロイ先" },
    ],
  },
  {
    id: "guides",
    en: "Guides",
    ja: "ガイド",
    pages: [
      { slug: "from-svelte", en: "Coming from Svelte", ja: "Svelte からの移行" },
      { slug: "migration", en: "Coming from Vue & React", ja: "Vue・React からの移行" },
      { slug: "npm-libraries", en: "Using npm Libraries", ja: "npm ライブラリの利用" },
      { slug: "ai", en: "AI Assistants", ja: "AI アシスタント" },
      { slug: "troubleshooting", en: "Troubleshooting", ja: "よくある問題" },
      { slug: "comparison", en: "Comparison", ja: "ほかのフレームワークとの比較" },
    ],
  },
  {
    id: "advanced",
    en: "Advanced",
    ja: "応用",
    pages: [
      { slug: "rust-server", en: "Rust Server", ja: "Rust サーバー" },
      { slug: "limitations", en: "Limitations", ja: "現在の制限" },
    ],
  },
  {
    id: "reference",
    en: "Reference",
    ja: "リファレンス",
    pages: [
      { slug: "template-syntax", en: "Template Syntax", ja: "テンプレートの書き方" },
      { slug: "blocks", en: "Blocks", ja: "ブロック" },
      { slug: "runes", en: "Runes", ja: "ルーン" },
      { slug: "runtime", en: "Runtime Functions", ja: "ランタイムの関数" },
      { slug: "api", en: "API Cheat Sheet", ja: "API 早見表" },
      { slug: "cli", en: "CLI", ja: "CLI" },
      { slug: "errors", en: "Error Reference", ja: "エラーリファレンス" },
      { slug: "releases", en: "Release Notes", ja: "リリースノート" },
    ],
  },
];

/** Every page in reading order. */
export const pages: NavPage[] = nav.flatMap((g) => g.pages);

export function groupOf(slug: string): NavGroup | undefined {
  return nav.find((g) => g.pages.some((p) => p.slug === slug));
}
