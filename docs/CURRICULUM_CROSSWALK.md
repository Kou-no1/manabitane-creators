# Phase 1.20 ローカル単元照合

実教材のコード・仕様、学習指導要領解説、残作業を関連付ける。実作品の審査記録は公開GitHubに保存しない。既存カタログの原文JSONとローカル照合記録を入力する。

`npm run audit:crosswalk -- .local/legacy.json .local/curriculum-evidence.json` は集計だけを出力。末尾に `--details` を付けるとローカル確認用の記録と未確認一覧。カタログのGit blob SHAを照合し、バイトが変わると再確認が必要。公式資料の許可URL（平成29年告示・算数/社会/理科）と既存カタログの明示学年×教科を検査。資料ページの妥当性、コードblobの現行性、実機動作は人の確認が必要。CLIが自動で調査するわけではない。

状態は documented-candidate（資料照合候補）まで。正式配当、掲載承認、起動は一切有効にしない。実装ソースと仕様記述の根拠を区別し、URL差分も未解決のまま記録。追加学年・別教科は既存カタログ変更の別承認後。学年非指定の教材には自動配当しない。

入力形式は schema:1, mode:local-curriculum-review, catalogBlob:40文字SHA, rows: 配列。各行は appId, grade, subject, unitId, unitTitle, reference(edition/url/pdfPage/printedPage/section), sources(repository/path/blobSha/kind), observed, learningUse, remaining, urlConflict。架空例は tests/curriculum-crosswalk.test.mjs。公開データ・既存アプリ・保存領域は変更しない。実データ、連絡先、秘密、審査証跡はgit管理外へ。

Phase 1.21: [作品別紹介準備](LOCAL_INTRODUCTIONS.md) に接続。実作品記録はローカルのみ。学年別の部分対応候補と全単元の検証を区別。


Phase 1.22: 国語・体育の公式解説URLを追加。任意の useKind は learning-content-candidate（既存記録の既定値）、teacher-prepared-practice、practice-reflection-support のいずれか。いずれも資料照合候補であって習得・技能評価・正式配当を保証しない。資料の記載箇所・適用学年・実機・ソース版の妥当性は人の確認を要する。既存 schema 1 は互換維持。


Phase 1.23: 音楽・外国語活動/外国語の公式解説URLを追加。外国語の既存教科キーは維持し、出力の curriculumSubject に小3・4=外国語活動、小5・6=外国語科を付加。小1・2を自動配当しない。useKind の guided-practice-support は指導や対面活動、実技と組み合わせた練習支援。演奏・発話の自動評価を意味しない。旧schema 1・記録は互換維持。


Phase 1.24: 任意の reviewFlags（重複不可）を追加。content-correction（内容の修正・再確認を優先）、scope-unverified（学年・読みに関する範囲未確認）、label-mismatch（名称差分）、data-handling-review（保存・通信等）、asset-accuracy-review（画像・図・記号の正確性）、rights-review（利用許諾）。いずれも人が記録する確認事項であり、自動判定・公式認証ではない。従来記録では空配列。内容修正優先作品数とフラグの件数を分ける。空配列でも公開承認はしない。
