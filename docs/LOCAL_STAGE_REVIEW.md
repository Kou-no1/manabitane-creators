# Phase 1.28 — 発達段階・活用場面のローカル確認
学年未指定か全学年の既存教材を、公式単元へ無理に配当せず別枠で記録する。単元照合記録と混ぜない。既存カタログの教科・発達段階ヒントの範囲内でのみ登録可能。学年指定教材、保留作品、先生専用業務ツールには自動適用しない。1作品1行、学年・単元の追加フィールド禁止。発達診断・技能評価・掲載・撮影許可は行わない。

schema:1, mode:local-stage-review, catalogBlob, rows。各行 appId, subject, stages, kind（foundation / learning-practice / daily-support / reflection-support）, sources（repository/path/blobSha/kind）、observed, learningGoals, learningUse, remaining, reviewFlags。確認フラグはコード内の固定値。実記録はgit管理外。根拠の種類（実装/仕様）を区別し、HEADの再確認を人が行う。観測記録の照合済み件数に混ぜない。

`npm run audit:stage -- .local/legacy.json .local/stage-evidence.json --details` で照合。既存の `npm run review:local` では必須3ファイルに加え、任意の4番目として発達段階別JSONを選択できる。単元対応の調査記録、発達段階別の調査記録、両者の重複のない合計を別々に表示。発達段階別の記録は正式単元の未確認を解消しない。入力変更・消去・ページ離脱で表示を消し、アップロードやブラウザー保存を行わない。