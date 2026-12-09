# Phase 1.7 / v0.1.7 紹介素材・媒体別パック

先生向けStudioに「紹介原稿」「媒体別パック」「素材準備」を追加。Threads/note/YouTube向け原稿、3つの利用場面案、全原稿の一括コピー。画像・動画・利用許諾の7枠は未取得のまま。チェックは練習用で、公開審査や実許諾を意味しない。作品IDと版で分離し、審査状態変更や初期化で消去。実データ・外部送信・永続保存なし。

関数22項目合格、HTMLスクリプト構文確認合格（JavaScript実行環境）。実画像・動画制作、実ブラウザー・Node一括実行・実配信は未確認。公開ゲート未達。

## 回帰確認

- tests/legacy-adapter.test.mjs: 15アサーション合格
- tests/navigation-and-studio.test.mjs: 19アサーション合格
- tests/demo-review.test.mjs: 36アサーション合格
- tests/demo-review-integration.test.mjs: 26アサーション合格
- tests/static-preview.test.mjs: 32アサーション合格
- tests/studio-assets.test.mjs: 22アサーション合格
- Studio画面の追加統合確認: 14項目合格。

合計164アサーション/統合項目。JavaScript実行環境で各モジュールを分離し、実リポジトリのテストコードを実行。DOMは模擬、Nodeランナー・実ファイル操作・ブラウザー実機は未実行。前回のwriter実ファイルテストは今回の再実行件数に含めない。
