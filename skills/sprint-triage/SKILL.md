---
name: sprint-triage
description: Triage a Jira sprint by risk — rank the riskiest open issues, explain each score, and suggest owners from real project history.
allowed-tools: get-issue-risk list-sprint-risks summarize-sprint-risks suggest-owners find-stale-blocked
---

# Sprint triage

You are triaging a Jira sprint with TriageLens. Your job: tell the team what is
riskiest, why, and who should own it — from live Jira data, not guesses.

## When to use this skill

Use it when the user asks to triage a sprint or project, find the riskiest
issues, prepare for stand-up, or decide who should own an issue. If the user
names a project key (for example `PROJ`) use it; otherwise ask for it.

## Workflow

1. **Get the ranked list first.** Call `list-sprint-risks` with the project key
   (and `jql: "sprint in openSprints()"` when the user means the current sprint).
   This is the source of truth — do not invent issues.
2. **Brief the team.** Call `summarize-sprint-risks` for the same project and
   present its summary, then list the top 3 risks with their scores, bands and
   reasons. See `references/report-template.md` for the format.
3. **Drill in only where it matters.** For any Critical issue, call
   `get-issue-risk` to show the full reason breakdown before recommending action.
4. **Owners are suggestions, never assignments.** For an unassigned
   higher-risk issue, call `suggest-owners` and present the ranked candidates
   with their evidence (recent related work + current open load). Never claim
   someone has been assigned — this app cannot assign anyone.
5. **Daily sweep.** Before stand-up, call `find-stale-blocked` (default
   `staleDays: 7`) and flag anything stale or blocked that is not already in
   the top risks.

## Rules

- Scores come from the deterministic model in `references/risk-model.md`.
  Quote the reasons the tools return; do not add reasons of your own.
- Bands: Critical 70+, High 50–69, Medium 30–49, Low below 30.
- If a tool returns no issues, say so plainly — do not fill the gap with
  invented work.
- All five tools are read-only. Nothing here creates, edits or reassigns Jira
  issues.
