# まなびたね Creators / 開発ブランチ

Phase 1.2 / v0.1.2 — 開発用。GitHub Pages・自動デプロイなし。本番公開・外部募集・実データ掲載は未承認。

- demo/index.html: 前回の架空カタログ・学年検索・詳細・作者ページの操作試作
- demo/review.html: 架空申請・審査・停止の独立した操作試作（認証や実台帳との接続なし）
- src/legacy-adapter.mjs: 既存カタログから審査候補への読み取り専用変換
- docs/LEGACY_COMPATIBILITY.md: 調査結果と公開前ゲート

ブラウザーでdemoファイルをローカルで開いて確認してください。外部の実アプリを開きません。noindexはアクセス制御ではありません。公開リポジトリに実台帳・連絡先・秘密情報・実申請や審査証跡を置かないこと。

Node 20以降:

    node --test tests/*.test.mjs
    node scripts/audit-legacy.mjs /path/to/local-legacy-catalog.json

CLIは件数等の集計だけを出力します。既存カタログからの変換は公開登録ではありません。アプリ本体・従来ポータル・保存キー・DNSを変更しません。

前回のPython生成器・設計書等はローカル配布ZIPに残しています。このブランチでは単体HTML試作と互換性モジュールを管理し、公開ビルドや実データ連携は別承認後に設計します。

## v0.1.2
単元を教科と学年の組で選択。先生の入口から Creator Studio（架空データ・6種の原稿）を試せます。詳しくは [設計・検証メモ](docs/NAVIGATION_AND_STUDIO.md)。
