# Phase 1.26 — 根拠ソースの版再照合（ローカル限定）
既存のカタログと単元照合記録に、確認者が収集したHEADのツリー情報を追加して比較する。ファイルパスごとに記録のSHAと観測SHAを照合。複数単元に同じパスがあっても一件に集約し、異なる旧SHAが記録されていれば競合扱い。作品ごとの既存指摘、保留、URL差分を保持。SHA一致は対象ファイルの一致のみで、教材全体の同一性・修正完了・実機・配信版・正式単元対応・素材許諾を証明しない。観測は利用者供給の資料で、CLIはGitHubへ接続しない。自動承認も行わない。

## 入力
schema:1, mode:local-source-observation, catalogBlob:既存原文JSONのGit blob SHA, observedOn:YYYY-MM-DD, sourceRef:HEAD, repositories:[{repository,treeSha,truncated,files:[{path,blobSha}]}]。SHAは40文字。確認できなかったリポジトリ・パスは省略可能。完全なツリーで対象blobが見つからなかった場合のみnullとする（truncated=trueでnullなら未確認）。記録にないパス、重複、未知の項目、カタログ版不一致は拒否。観測時点より後の変更は検知できない。

## 判定
- matching: 記録SHAと観測SHAが一致。
- changed / not-in-observed-tree / conflicting-evidence: 最新ソースと根拠の再確認が必要。素材撮影保留。
- unobserved: 未確認。素材撮影保留。
既存の内容修正・URL・根拠版差分保留は一致しても解除しない。captureAuthorized、findingsResolved、publicationApprovedは常にfalse。指摘の解決は別途、修正内容・テスト・再審査を人が確認する。

`npm run audit:source-review -- .local/legacy.json .local/curriculum-evidence.json .local/source-observation.json` は集計のみ。末尾 `--details` でファイル別・作品別・単元別の出力。実記録はGit管理外に保存。14件のNodeテストを追加。