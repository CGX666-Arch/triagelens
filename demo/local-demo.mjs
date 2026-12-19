/**
 * TriageLens local demo harness — runs all five MCP tools' pure logic
 * offline against the sample Jira data in test/fixtures/issues.json.
 *
 * This is the same code path the Forge resolvers use (src/risk.ts); only the
 * Jira fetch step is replaced by fixtures, because there is no live Jira
 * site in this environment. Run: `node demo/local-demo.mjs`
 */
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import {
  rankIssues,
  scoreIssue,
  suggestOwners,
  summarizeRisks,
} from '../src/risk.ts';

const __dirname = dirname(fileURLToPath(import.meta.url));
const NOW = new Date('2026-12-06T12:00:00.000Z');
const issues = JSON.parse(readFileSync(join(__dirname, '..', 'test', 'fixtures', 'issues.json'), 'utf8'));
const byKey = Object.fromEntries(issues.map((i) => [i.key, i]));

const section = (title) => console.log(`\n=== ${title} ===`);
const dump = (value) => console.log(JSON.stringify(value, null, 2));

console.log('TriageLens — local demo (sample data, fixed clock 2026-12-06)');
console.log('Project DEMO, 5 open issues + 1 Done issue (excluded from rankings).');

// Tool 1 — get-issue-risk
section('Tool 1: get-issue-risk  { issueKey: "DEMO-101" }');
dump(scoreIssue(byKey['DEMO-101'], NOW));

// Tool 2 — list-sprint-risks
section('Tool 2: list-sprint-risks  { projectKey: "DEMO", maxResults: 5 }');
dump(
  rankIssues(issues, NOW).map((r) => ({
    key: r.key,
    score: r.score,
    band: r.band,
    summary: r.summary,
    reasons: r.reasons,
  })),
);

// Tool 3 — summarize-sprint-risks
section('Tool 3: summarize-sprint-risks  { projectKey: "DEMO" }');
console.log(summarizeRisks(rankIssues(issues, NOW), 'DEMO'));

// Tool 4 — suggest-owners
section('Tool 4: suggest-owners  { issueKey: "DEMO-101" }');
const history = [
  byKey['DEMO-104'],
  { ...byKey['DEMO-104'], key: 'DEMO-107', assignee: 'Alice Chen', assigneeAccountId: 'alice-1' },
  { ...byKey['DEMO-104'], key: 'DEMO-108', assignee: 'Alice Chen', assigneeAccountId: 'alice-1' },
];
const workload = new Map([
  ['alice-1', 5],
  ['carol-1', 1],
]);
dump({
  issueKey: 'DEMO-101',
  candidates: suggestOwners(byKey['DEMO-101'], history, workload),
  note: 'Suggestions only — TriageLens never assigns anyone.',
});

// Tool 5 — find-stale-blocked
section('Tool 5: find-stale-blocked  { projectKey: "DEMO", staleDays: 7 }');
const ranked = rankIssues(issues, NOW);
dump({
  projectKey: 'DEMO',
  staleDays: 7,
  stale: ranked.filter((r) => r.daysSinceUpdate >= 7).map((r) => `${r.key} (${r.daysSinceUpdate}d)`),
  blocked: ranked.filter((r) => r.blockedBy.length > 0).map((r) => `${r.key} blocked by ${r.blockedBy.join(', ')}`),
});

console.log('\nDone. In production these same functions run behind the rovo:mcp');
console.log('tools (manifest.yml) against live Jira data via src/jira.ts.');
