# TriageLens — Sprint Risk Triage for Jira

**Codegeist 2026 · Category: Apps for Software Teams · Bonus: Best app with
Atlassian MCP** (also qualifies for Best Agents via `rovo:skill`)

TriageLens gives software teams the context to ship with confidence: it ranks
a sprint's open Jira issues by delivery risk, explains every point of the
score, and suggests owners from real project history — through five read-only
MCP tools any AI agent can call, plus a Jira issue panel and a Sprint Risk
Board project page.

> **Status (2026-12-06):** Built and validated locally. `forge lint` /
> `forge deploy` / `forge install` are **blocked on an Atlassian account login**
> — no account was created for this build (see
> [docs/SUBMISSION-CHECKLIST.md](docs/SUBMISSION-CHECKLIST.md)). Everything
> that can be verified without a login is verified: 20/20 unit tests,
> `tsc --noEmit` clean, and an offline demo harness that runs all five tools
> against sample Jira data.

## How it works

```
Jira (REST API, asApp) → Forge functions (src/tools.ts)
                          → rovo:mcp tools (5) → Rovo Studio / any MCP agent
                          → rovo:skill SKILL.md workflow
                          → jira:issuePanel + jira:projectPage (UI Kit 2)
```

### The risk model (deterministic, explainable)

Implemented in [`src/risk.ts`](src/risk.ts), tested in
[`test/risk.test.mjs`](test/risk.test.mjs). Score 0–100, capped; every point
has a human-readable reason.

| Signal | Points |
| --- | --- |
| Priority (Highest 30 / High 22 / Medium 12 / Low 4 / Lowest 2 / unset 8) | 2–30 |
| Staleness (≥14d: 20; ≥7d: 12; ≥3d: 6) | 0–20 |
| Due date (overdue: 15; due ≤2d: 6; High+ with no due date: 5) | 0–15 |
| Unassigned | 10 |
| Blocked by an open issue | 12 |
| Issue type (Bug: 5; Incident: 8) | 0–8 |
| Open > 30 days | 5 |

Bands: **Critical ≥ 70, High 50–69, Medium 30–49, Low < 30.**

### The five MCP tools (`rovo:mcp`, all read-only `GET`)

| Tool | What it does |
| --- | --- |
| `get-issue-risk` | Score + explain one issue (`issueKey`) |
| `list-sprint-risks` | Rank the riskiest open issues (`projectKey`, optional `jql`, `maxResults`) |
| `summarize-sprint-risks` | Plain-language sprint briefing: band counts, top 3, focus next |
| `suggest-owners` | Ranked owner candidates with evidence (recent related work vs current open load). Suggestions only — never assigns |
| `find-stale-blocked` | Stale (default ≥7 days without update) + blocked issues for stand-up |

### Jira UI

- **Issue panel** (`jira:issuePanel`): risk card on the current issue — score,
  band, overdue/blocked flags, every reason, and a *Suggest owners* button.
- **Sprint Risk Board** (`jira:projectPage`): ranked board with band filters,
  refresh, and the sprint briefing.

### Agent skill (`rovo:skill`)

[`skills/sprint-triage/SKILL.md`](skills/sprint-triage/SKILL.md) packages the
five tools into a step-by-step triage workflow with the risk model and a
report template as references — this is also what makes the app eligible for
the **Best Agents** bonus.

## Project layout

```
manifest.yml                  Forge manifest (UI + MCP + skill + actions)
package.json                  @forge/api 8, @forge/react 12, @forge/bridge 7, @forge/resolver 2
src/
  risk.ts                     Deterministic risk engine (zero dependencies)
  jira.ts                     Jira Cloud REST via @forge/api (search/jql, issue)
  tools.ts                    The 5 MCP tool implementations (direct exports)
  index.ts                    UI Resolver only (invoke from the frontend)
  frontend/index.tsx          UI Kit 2: issue panel + Sprint Risk Board
skills/sprint-triage/         SKILL.md + references (risk model, report template)
test/                         20 node:test unit tests + manifest contract tests
demo/local-demo.mjs           Offline harness: all 5 tools on sample Jira data
docs/                         DESCRIPTION, TESTING, SUBMISSION-CHECKLIST
video/triagelens-demo.mp4     Demo video (< 5 min)
```

## Validate locally (no Atlassian account needed)

```bash
npm install
npm test            # 20/20 unit + manifest contract tests
npm run typecheck   # tsc --noEmit, clean
node demo/local-demo.mjs   # all five tools against sample data
```

`forge lint` requires `forge login` (Forge CLI 16 gates it behind auth) — see
[docs/TESTING.md](docs/TESTING.md) for the deploy/install steps once logged in.

## Why this concept

- **Best MCP fit:** triage is a *tool-shaped* problem — deterministic lookups
  and scoring that agents need to call, not a chat persona. MCP tools are
  invocable from Rovo Studio *and* third-party agents (via the bundled
  `SKILL.md`), while a `rovo:agent` would add activation and prompting
  overhead for the same job.
- **Why not Teamwork Graph:** graph ingestion adds a connector and a data
  pipeline for a problem that lives entirely in Jira already; the value here
  is ranking and explanation, not cross-system joining.
- **Why not Marketplace (as primary):** publishing needs a listing review
  cycle that is risky against the Dec 22 deadline; the app is structured so
  a Marketplace submission can follow from the same codebase.

## Credits

Built by **神** (alias: 陈冠希) for Codegeist 2026. No real name is used in
any project material.
