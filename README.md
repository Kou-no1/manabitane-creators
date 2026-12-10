# まなびたね Creators / 開発ブランチ

Phase 1.35 / v0.1.35 — 開発用。GitHub Pages・自動デプロイなし。本番公開・外部募集・実データ掲載は未承認。

- demo/index.html: 前回の架空カタログ・学年検索・詳細・作者ページの操作試作
- demo/review.html: 同一タブの統合審査デモへの案内（認証・実台帳なし）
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

## v0.1.5
先生→ページ下部「審査・掲載停止を試す（運営デモ）」。掲載・停止を同一タブの検索、詳細、作者、関連、Studioに反映。再読込で架空初期状態に戻ります。作品詳細に3ステップの操作イメージと利用条件を追加。実素材・動画ではありません。詳しくは [架空審査ゲート](docs/DEMO_REVIEW_GATE.md)。

## v0.1.6 静的ページ・特集

Node 20以降で `node scripts/build-static-preview.mjs` を実行し、`dist/static-preview/index.html` をブラウザーで開く。`--scenario=approved` で架空候補を追加、`--scenario=stopped` で停止後の全ページ再生成を試せます。生成フォルダーはgit管理外・上書き専用。自分のファイルを保存しないでください。本番用URL・sitemap・デプロイは未設定です。 [静的ページ仕様](docs/STATIC_PREVIEW.md)

## v0.1.7
先生→Creator Studio→「紹介原稿」「媒体別パック」「素材準備」。7枠のチェックは練習のみ。 [QA・素材仕様](docs/STUDIO_ASSETS_QA.md)

## v0.1.8
先生→作品紹介申請（3段階の架空自己申告）→審査室。先生・保護者→架空相談→審査室（優先案件・停止対応）。同一タブのメモリ内だけで操作。実データ・認証・外部送信なし。[運営設計](docs/OPERATIONS_DESIGN.md)

## v0.1.9
先生→作者の掲載状況・更新依頼、運営報告の見本。実作者アカウントは未実装。架空の変更依頼は運営者の操作で再審査・撤回へ進む。週次報告は現在の操作セッションの見本で実績ではない。[運営ダッシュボード仕様](docs/OPERATIONS_DASHBOARD.md)

## v0.1.10
既存46作品の読み取り分類監査と、先生→特集記事をつくる、を追加。実作品の登録・掲載なし。[カタログ監査](docs/CURRICULUM_AUDIT.md)／[特集編集](docs/EDITORIAL_DEMO.md)

## v0.1.11
目的別トップ導線、選択条件の個別解除、高コントラスト・文字拡大の試作、確認済み架空素材のみ表示する契約。実素材は未取得。 [仕様と検証](docs/LANDING_MEDIA.md)

開発QA：`npm test` / `npm run qa:browser`（Chrome/Chromium必須）。GitHub Actionsは開発ブランチのテスト専用で配信しません。

## v0.1.12
初期閲覧は児童向け。検索語はタブのメモリのみ。`npm run qa:interactions`（Node22以上、Chrome/Chromium）で実幅・実DOM操作を検証。[操作QA](docs/INTERACTION_QA.md)

架空素材のローカル画像検査：`src/verify-demo-media.mjs`。実素材を登録する処理ではありません。

## v0.1.13
役割別の使い方ガイドと招待制試験運営準備メモ。 [利用ガイド仕様](docs/GUIDE_DEMO.md)／[試験運営の準備](docs/PILOT_PREPARATION.md)

ローカルの紹介素材付き試作：`npm run preview:media`（Chrome/Chromium）。架空の説明カード2枚を生成・検証して独立したプレビューを作る。実アプリの画面や動画ではなく、公開・素材許諾を意味しない。

## v0.1.14
架空のサーバー側運営台帳と権限別HTTP試作。`npm run pilot:local` はループバック・メモリ限定。実認証や実データ管理には使わない。既存ブラウザーUIと未接続。[仕様](docs/PILOT_LEDGER.md)

## v0.1.15
`npm run pilot:local` のコンソールに表示されるローカルURLから架空の役割別管理画面を試せます。[管理画面仕様](docs/PILOT_UI.md)。本番認証や永続台帳ではありません。

## v0.1.16
`npm run pilot:local -- --persistent` で架空履歴のみローカル保存。`--recover-backup` は別フォルダーへの復元練習。復元時はCreators掲載を安全保留。 [保存・復元仕様](docs/PILOT_STORAGE.md)。実台帳ではありません。

## v0.1.17
架空相談・作者更新依頼・集計をサーバー台帳と履歴保存に統合。[相談・依頼仕様](docs/PILOT_CASES.md)。実相談受付なし。

## v0.1.18
運営報告（操作連番と現在値）、架空集計CSV、週2時間を初期値とした仮の作業計画。[報告仕様](docs/PILOT_REPORT.md)。実測・外部送信はなし。

## v0.1.19
架空の静的紹介に単元別ページと教材別の学び方提案を追加。`npm run preview:build` でローカル生成。SEO用の見本で、実公開・正式単元照合ではない。[仕様](docs/STATIC_PREVIEW.md)

## v0.1.20
実教材のローカル資料照合・版確認のCLIを追加。正式配当・掲載承認なし。[仕様](docs/CURRICULUM_CROSSWALK.md)

## v0.1.21
ローカル単元照合候補から作品別紹介原稿・素材撮影計画・未確認学年の一覧を生成する `npm run prepare:introductions`。実素材・正式配当・掲載は未承認。[仕様](docs/LOCAL_INTRODUCTIONS.md)

## v0.1.22
国語・体育をローカル照合対象に追加。教材内容、教材作成・練習支援、実活動の記録・振り返り支援を区別する。正式配当や掲載は未承認。

## v0.1.23
音楽・外国語の照合を追加。外国語活動（小3・4）と外国語科（小5・6）を既存カタログの教科キーを変更せず区別。対面活動・実技の練習支援を別種別で扱う。実作品の照合記録はローカルのみ。

## v0.1.24
ローカル照合記録に内容修正優先・範囲未確認等のフラグを追加。内容修正が必要な作品は素材撮影計画を保留扱いにする。既存schema 1記録は互換維持。実作品の審査記録はローカルのみ。

## v0.1.25
資料照合から作品別の開発引き継ぎ原稿を生成する `npm run prepare:handoffs` を追加。修正優先と重点確認、根拠版、再確認条件を分離。未送信・未承認。[仕様](docs/LOCAL_REVIEW_HANDOFF.md)

## v0.1.26
根拠ファイルのHEAD観測情報と照合記録を比較する `npm run audit:source-review`。変更・未確認時は再確認、SHA一致でも既存修正指摘は解除しない。[仕様](docs/LOCAL_SOURCE_REVIEW.md)

## v0.1.27
`npm run review:local` で単元照合・根拠版確認の専用ローカル画面。実データはブラウザー内のみ。公開・修正完了判定なし。[仕様](docs/REVIEW_WORKBENCH.md)

## v0.1.28
学年未指定・全学年教材の発達段階別記録を単元対応と分離し、ローカルワークベンチの任意4番目の入力に追加。 [仕様](docs/LOCAL_STAGE_REVIEW.md)

## v0.1.29
発達段階別教材の紹介原稿・素材撮影計画・個別引継ぎ原稿をローカル生成。実素材・正式配当・公開は未承認。[仕様](docs/STAGE_INTRODUCTIONS.md)

## v0.1.30
単元別・発達段階別の紹介ページ構成プレビューをローカルワークベンチに統一。根拠版変更・観測不足・修正指摘は撮影保留を維持。実素材・掲載・正式対応は未承認。[仕様](docs/REVIEW_WORKBENCH.md)

## v0.1.31
実教材の資料照合に基づく内部編集用の媒体別原稿案。先生・保護者を切り替え、Threads、note、YouTube、OGP・縦型素材の構成を確認・コピーできる。投稿・公開・素材取得・作者確認は未実施。[仕様](docs/LOCAL_MARKETING_DRAFTS.md)

## v0.1.32
素材準備・確認一覧をローカルワークベンチに追加。単元・発達段階別の予定枠、修正・根拠再確認、未調査・用途整理を重複なく整理。今回のタブ内の計画確認印、絞り込みと内部一覧コピー。実素材・許諾・掲載は未承認。[仕様](docs/LOCAL_MEDIA_QUEUE.md)

## v0.1.33
架空作者のポートフォリオ・教科別制作テーマ・作品のねらい・活用案を追加。先生・保護者向け作者探索と静的見本を更新。実作者の登録、本人確認、実績、外部リンクは未実装。[仕様](docs/CREATOR_PORTFOLIO.md)

## v0.1.34
架空作者向けマーケティングダッシュボード。7日・30日見本、作品別表示回数・移動操作回数・流入元集計・振り返り原稿。実アクセス計測・個人追跡・認証・公開はなし。[仕様](docs/AUTHOR_ANALYTICS.md)

## v0.1.35
静的見本の検索意図候補・固有メタ情報と内部リンク監査を追加。`npm run audit:seo` は架空4シナリオをメモリ内で検査。ローカル生成前の監査、noindex維持。実検索需要・順位・検索登録は未確認・未実施。[仕様](docs/SEO_PREVIEW_AUDIT.md)
