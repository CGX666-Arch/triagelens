# TriageLens — Sprint Risk Triage for Jira

**Category:** Apps for Software Teams
**Bonus prizes:** Best app with Atlassian MCP (primary) · Best Agents — Rovo /
Assignable agents (secondary, via the bundled `rovo:skill`)

## What it does

Every sprint has the same problem: the riskiest work hides in plain sight.
A Highest-priority bug nobody owns, untouched for two weeks, overdue, and
blocked by another ticket — while the team argues about what to work on next
from gut feel. TriageLens answers that question from live Jira data.

TriageLens is a Forge app that scores every open issue in a project from
**0–100 on delivery risk** — and explains every point. It exposes that
scoring as **five read-only MCP tools** any AI agent can call, packages the
workflow as a reusable **Rovo skill**, and shows the same results in Jira
itself: a risk card on each issue and a Sprint Risk Board project page.

Ask an agent, in plain language:

> "Summarize the riskiest open issues this sprint and suggest owners."

The agent calls `list-sprint-risks` and `summarize-sprint-risks` for the
briefing, drills into Critical issues with `get-issue-risk`, and proposes
owners with `suggest-owners` — each suggestion backed by evidence: who
recently worked on issues in the same components, and how much open work
they already carry.

## Features

- **Deterministic, explainable risk score (0–100).** Priority, staleness,
  overdue status, missing assignee, blockers, issue type and age. No LLM
  judgement, no black box — two runs on the same data always return the same
  score, and every point ships with its reason.
- **Five MCP tools (`rovo:mcp`, all read-only `GET`):**
  `get-issue-risk`, `list-sprint-risks`, `summarize-sprint-risks`,
  `suggest-owners`, `find-stale-blocked`.
- **Reusable agent skill (`rovo:skill`).** `skills/sprint-triage/SKILL.md`
  turns the five tools into a step-by-step triage workflow (rank → brief →
  drill in → suggest owners → daily stale/blocked sweep), with the risk model
  and a stand-up report template as references. Also usable by third-party
  agents.
- **Jira issue panel.** A risk card on every issue: score, band
  (Critical / High / Medium / Low), overdue and blocked flags, the full
  reason breakdown, and a *Suggest owners* button.
- **Sprint Risk Board (Jira project page).** The ranked board with band
  filters, refresh, and the plain-language sprint briefing.
- **Owner suggestions from real history.** Candidates are ranked by recent
  work in the same project/components, penalized by current open workload.
  Suggestions only — TriageLens never assigns anyone and never modifies any
  issue. Every tool is read-only.
- **Built for the "context" theme.** The app turns connected Jira context —
  priorities, dates, links, history — into a decision a team can act on in
  stand-up.

## How it was built

Forge (Node.js 24 runtime, UI Kit 2 / `@forge/react`, TypeScript). The risk
engine (`src/risk.ts`) is dependency-free and unit-tested offline; Jira data
comes from the Jira Cloud REST API via `@forge/api` (`GET /rest/api/3/issue`,
`GET /rest/api/3/search/jql`) under the `read:jira-work` and `read:jira-user`
scopes only. Rovo/MCP actions are backed by direct named exports
(`src/tools.ts`); the UI Resolver (`src/index.ts`) wraps the same functions,
so the panel, the board and the agents can never disagree.

## Testing

See `docs/TESTING.md`. Offline: `npm test` (20 unit + manifest-contract
tests), `npm run typecheck`, `node demo/local-demo.mjs` (all five tools
against sample Jira data). Live: install on a Jira Cloud developer site,
open the Sprint Risk Board, and ask Rovo Studio to triage the sprint.

## Links

- Source: this repository (`manifest.yml`, `src/`, `skills/`, `test/`, `demo/`)
- Demo video: `video/triagelens-demo.mp4` (under 5 minutes)
- Creator: 神 (alias: 陈冠希)
