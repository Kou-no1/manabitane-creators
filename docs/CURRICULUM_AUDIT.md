# Phase 1.10 既存カタログ・学年分類監査

2026-12-09 / 読み取りのみ。出典: https://github.com/Kou-no1/kou-no1.github.io/blob/main/portal/_catalog.json (blob 46cdb9ca0f33d68839b370f526f32bf2857cb9b7)。

```json
{
  "mode": "local-review-only",
  "sourceCount": 46,
  "eligibleCandidates": 46,
  "held": 0,
  "classification": {
    "purpose-first": 10,
    "explicit-grade": 20,
    "broad-grade": 1,
    "stage-recommendation": 15,
    "undetermined": 0
  },
  "legacyGradeScope": {
    "specified": 20,
    "unspecified": 24,
    "all": 2
  },
  "missingMedia": {
    "guide": 36,
    "demo": 15,
    "image": 0
  },
  "reviewPrompts": {
    "camera-or-media-review": 1,
    "external-sync-review": 1,
    "storage-review": 7
  },
  "needsUnitReview": 36,
  "officiallyAligned": 0,
  "publicationApproved": 0,
  "launchEnabled": 0
}
```

## 判定
- purpose-first: 成人先生向け授業支援/学校行事を優先し、単元の強制割当をしない。学年フィルタの適否は別途確認。
- explicit-grade/broad-grade: 既存ソース記載の学年のみ保持。教科×学年の組を維持。
- stage-recommendation: 発達段階ヒントのみ、学年配当を確認済みとは扱わない。
- undetermined: 学年も段階ヒントも確定できない。
- 公式資料: [文部科学省 平成29・30・31年改訂学習指導要領（本文、解説）](https://www.mext.go.jp/a_menu/shotou/new-cs/1384661.htm?nt=1) を参照索引として確認。個別教材の実装・解説該当箇所・適用範囲は未照合。正式単元の確認済み件数0。
- ガイド・動画・画像はメタデータ有無のみ確認。実リンク/画像/動画・許諾・内容・画質は未確認。
- カメラ/外部同期/保存に関するフラグはカタログ説明文の文字列に基づく再確認用の手がかり。実際の情報収集・安全性は未確認。自動合否には用いない。

個別候補をローカルで確認するには、取得済みカタログをgit管理外へ保存し、`node scripts/audit-curriculum.mjs .local/legacy.json --details > .local/curriculum-review.json`。データを公開GitHubへ追加しない。既存のID・URL・保存データには触れない。単元照合、学習内容、権利、安全性を個別に確認してから別途承認。今回11項目の関数テストをJS実行環境で合格確認。Nodeランナーは未実行。
