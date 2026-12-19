# TriageLens — Submission Checklist (Codegeist 2026)

Deadline: **Dec 22, 2026, 12:00 PM Pacific** (= Dec 23, 04:00 Beijing).
Judging Jan 5–Feb 3, 2027; winners ~Feb 15, 2027.

## Done (in this directory)

- [x] Forge app source: `manifest.yml`, `src/` (risk engine, Jira REST,
      5 MCP tools, UI resolver, UI Kit 2 frontend), `skills/sprint-triage/`
- [x] Offline validation: 20/20 `npm test`, `tsc --noEmit` clean,
      `node demo/local-demo.mjs` runs all 5 tools on sample data
- [x] Demo video: `video/triagelens-demo.mp4` (< 5 min)
- [x] English description: `docs/DESCRIPTION.md`
- [x] Testing/installation instructions: `docs/TESTING.md`
- [x] Design review by Gemini (Antigravity CLI): routing fix applied
      (actions → direct `tools.*` exports), `allowed-tools` delimiter fix
- [x] Concept choice documented: **Apps for Software Teams** +
      **Best app with Atlassian MCP** (primary) + **Best Agents** (secondary
      via `rovo:skill`). See README.md "Why this concept".
- [x] No real name used anywhere (creator: 神 / alias 陈冠希)

## Still needs the user (account steps — cannot be done by the agent)

1. **Atlassian account + Jira Cloud developer site** (free):
   create at https://www.atlassian.com/software/jira/free (or
   https://id.atlassian.com/signup). Needed for `forge login`.
2. **In this directory, with the account from step 1:**
   ```bash
   npm install -g @forge/cli
   forge login
   forge register     # replaces the placeholder app id in manifest.yml
   forge lint         # should pass once logged in
   forge deploy
   forge install      # pick the dev site; accept read:jira-work + read:jira-user
   ```
   Then follow `docs/TESTING.md` §4–5 to verify the UI and the MCP tools
   live (issue panel, Sprint Risk Board, Rovo Studio triage).
   Optional but recommended before submitting: record 30–60 s of the live
   Jira UI and splice it into `video/triagelens-demo.mp4` (current video
   shows the real terminal runs + labelled UI mock-ups, because no live
   site exists yet).
3. **Devpost account + submission** (free):
   https://codegeist2026.devpost.com — Register for the hackathon, then
   submit with:
   - Category: **Apps for Software Teams**
   - Bonus prizes: **Best app with Atlassian MCP**; also tick **Best Agents**
     (the `rovo:skill` module qualifies)
   - Description: paste `docs/DESCRIPTION.md`
   - Demo video: upload `video/triagelens-demo.mp4` to YouTube (unlisted is
     fine) and link it — Devpost requires a video URL, not a file
   - Code: link this directory's repository (create a public GitHub repo
     from it, or upload as a zip if Devpost allows)
   - Testing instructions: paste `docs/TESTING.md`
   - Eligibility: enter residence truthfully — mainland China is NOT on the
     exclusion list in the official rules (§3), so a mainland China entrant
     is eligible. Do not claim any other residence.
4. **(Optional, after the hackathon):** Marketplace listing for the
   "Best Marketplace published app" bonus — needs a separate Marketplace
   vendor submission and review; not required for the main prizes.

## Known limitations to be upfront about

- `forge lint` / `forge deploy` / `forge install` have NOT been run
  successfully: Forge CLI 16 gates all three behind `forge login`, and no
  Atlassian account was created for this build (per the task constraints).
  The manifest is instead covered by offline contract tests
  (`test/manifest.test.mjs`) that enforce the documented `rovo:mcp` /
  `rovo:skill` limits, plus a Gemini design review against the current
  Forge docs. The first live `forge lint` after login is the remaining
  verification step — budget 15 minutes for it before the deadline.
- The demo video shows real terminal output (tests + demo harness) and
  labelled UI mock-ups rendered from the same sample data; it does not show
  a live Jira install, because that needs the account in step 2.
