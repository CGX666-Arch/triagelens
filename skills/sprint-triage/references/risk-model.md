# TriageLens risk model

Deterministic score, 0–100, capped at 100. Every point has a reason string
returned by the tool, so the score can always be audited.

| Signal | Points | Rule |
| --- | --- | --- |
| Priority | 2–30 | Highest 30, High 22, Medium 12, Low 4, Lowest 2, unset 8 |
| Staleness | 0–20 | No update for ≥14 days: 20; ≥7 days: 12; ≥3 days: 6 |
| Due date | 0–15 | Overdue: 15; due within 2 days: 6; High+ priority with no due date: 5 |
| Unassigned | 0–10 | No assignee: 10 |
| Blocked | 0–12 | Blocked by an open issue: 12 |
| Issue type | 0–8 | Bug: 5; Incident: 8 |
| Age | 0–5 | Open for more than 30 days: 5 |

Bands: Critical ≥ 70, High 50–69, Medium 30–49, Low < 30.

The model deliberately uses only Jira fields (no LLM judgement), so two runs
on the same data always return the same score. It is implemented in
`src/risk.ts` and unit-tested in `test/risk.test.mjs`.
