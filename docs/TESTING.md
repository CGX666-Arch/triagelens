# TriageLens — Testing & Installation Instructions (for judges)

## 0. What you need

- A free Atlassian account and a free Jira Cloud developer site
  (https://www.atlassian.com/software/jira/free — or use an existing Jira
  Cloud site where you are a site admin).
- Node.js 22+ and npm. Forge CLI 16 is used (`npm install -g @forge/cli`).
- A Jira project with at least a few open issues (the app is most
  interesting with mixed priorities, an overdue issue, an unassigned issue
  and a blocked issue). The sample data in `test/fixtures/issues.json`
  shows the shapes the app expects.

No payment is needed at any step: Forge's free tier covers this app
(256 MB function, no storage, no egress beyond Jira API calls).

## 1. Offline checks (no Atlassian account needed, ~1 minute)

```bash
npm install
npm test            # 20/20: risk-engine unit tests + manifest contract tests
npm run typecheck   # tsc --noEmit — clean
node demo/local-demo.mjs   # runs all five MCP tools against sample Jira data
```

Expected: all tests pass; the demo prints a 97/100 Critical risk for
`DEMO-101`, a ranked list, a sprint briefing, owner suggestions
(Carol Wang first — less loaded than Alice Chen despite fewer related
issues), and the stale/blocked sweep.

## 2. Log in and register the app (~5 minutes)

```bash
forge login                       # browser login with your Atlassian account
forge register                    # replaces the placeholder app id in manifest.yml
```

The checked-in `manifest.yml` carries the placeholder id
`ari:cloud:ecosystem::app/00000000-0000-0000-0000-000000000000` on purpose —
`forge create`/`forge register` are the only steps that mint a real id, and
they need a human login. After registering, `forge lint` should pass.

## 3. Deploy and install (~5 minutes)

```bash
forge deploy                      # deploys to the development environment
forge install                     # pick your Jira Cloud developer site, then
                                  # accept the read:jira-work + read:jira-user scopes
```

To iterate on the UI without redeploying, use `forge tunnel` (it proxies
your local code into the installed app) and refresh the Jira page.

## 4. Try the Jira UI

1. Open any issue in the project → the **TriageLens — Issue Risk** panel
   shows the score, band, overdue/blocked flags and every reason.
   Click **Suggest owners for this issue**.
2. From the project sidebar → **TriageLens — Sprint Risk Board**: the
   ranked board, the sprint briefing, band filters (All / Critical / High /
   Medium / Low) and Refresh.

## 5. Try the MCP tools (Rovo Studio)

1. In Rovo Studio, create an agent and add the **TriageLens MCP** server
   (it appears once the app is installed; Rovo must be activated on the site).
2. Ask: *"Summarize the riskiest open issues this sprint and suggest owners."*
   Expected: the agent calls `list-sprint-risks` + `summarize-sprint-risks`,
   lists the top risks with scores and reasons, and suggests owners with
   evidence. Ask a follow-up such as *"Why is PROJ-123 risky?"* — the agent
   calls `get-issue-risk` and quotes the reasons.
3. The bundled skill (`skills/sprint-triage/SKILL.md`) is registered with
   the Atlassian Skills Registry on install; agents can also invoke the
   `sprint-triage` skill directly.

## 6. Try the skill with a third-party agent

Copy `skills/sprint-triage/` into any agent that supports Agent Skills
(`SKILL.md` + `allowed-tools`) and point it at the Atlassian MCP server URL
for the installed app. The skill's workflow (rank → brief → drill in →
suggest owners → daily sweep) works unchanged.

## 7. What the app deliberately does NOT do

- It never creates, edits, transitions or assigns any Jira issue. Every
  action is `actionVerb: GET`.
- It never calls any external service. All data comes from the Jira Cloud
  REST API on the installed site.
- It stores nothing: no Forge storage, no database, no user data leaves
  the Atlassian Cloud.

## Troubleshooting

- `forge lint` says "Not logged in": expected — run `forge login` first.
- `forge create` asks for a Developer Space: that is the account-bound
  step; `forge register` in this directory is the shorter path.
- Rovo MCP server not listed in Rovo Studio: confirm Rovo is activated on
  the site and the app is installed (not only deployed).
- `GET /rest/api/3/search/jql` returns only `id` fields: the app always
  requests `fields` explicitly; if you call the endpoint by hand, do the same.
