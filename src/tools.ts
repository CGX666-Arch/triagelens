/**
 * TriageLens tool implementations — the five MCP actions as plain async
 * functions of a payload object.
 *
 * IMPORTANT (Forge routing): Rovo/MCP actions must be backed by DIRECT named
 * exports — the `Resolver` class is for UI `invoke` calls only (see
 * developer.atlassian.com "Build a Rovo MCP hello world app": the function
 * module handler is a single exported function such as
 * `issue-reader-mcp.getIssue`). So each action in manifest.yml points at
 * its own function module whose handler is one of these exports
 * (`tools.getIssueRisk`, ...). The UI resolver in src/index.ts wraps these
 * same functions for the issue panel / project page, so the two surfaces
 * can never drift apart.
 *
 * Every tool is read-only: no Jira issue is ever created, updated or
 * transitioned by this app.
 */
import { fetchIssue, fetchOpenProjectIssues, fetchOpenWorkload } from './jira';
import {
  rankIssues,
  scoreIssue,
  suggestOwners,
  summarizeRisks,
  type RiskResult,
} from './risk';

export type ToolPayload = Record<string, unknown>;

const str = (v: unknown): string => (typeof v === 'string' ? v : '');
const num = (v: unknown, fallback: number): number => {
  const n = typeof v === 'number' ? v : Number(v);
  return Number.isFinite(n) ? n : fallback;
};

/** Tool 1 — get-issue-risk: score + explain one issue. */
export async function getIssueRisk(payload: ToolPayload): Promise<RiskResult> {
  if (!str(payload.issueKey)) throw new Error('issueKey is required, e.g. PROJ-123.');
  const issue = await fetchIssue(str(payload.issueKey));
  return scoreIssue(issue);
}

/** Tool 2 — list-sprint-risks: ranked riskiest open issues. */
export async function listSprintRisks(
  payload: ToolPayload,
): Promise<{ projectKey: string; count: number; risks: RiskResult[] }> {
  if (!str(payload.projectKey)) throw new Error('projectKey is required, e.g. PROJ.');
  const max = Math.max(1, Math.min(50, Math.floor(num(payload.maxResults, 10)) || 10));
  const { issues } = await fetchOpenProjectIssues(
    str(payload.projectKey),
    str(payload.jql) || undefined,
    50,
  );
  return {
    projectKey: str(payload.projectKey).toUpperCase(),
    count: issues.length,
    risks: rankIssues(issues).slice(0, max),
  };
}

/** Tool 3 — summarize-sprint-risks: plain-language briefing. */
export async function summarizeSprintRisks(
  payload: ToolPayload,
): Promise<{ projectKey: string; summary: string; risks: RiskResult[] }> {
  if (!str(payload.projectKey)) throw new Error('projectKey is required, e.g. PROJ.');
  const max = Math.max(1, Math.min(50, Math.floor(num(payload.maxResults, 10)) || 10));
  const { issues } = await fetchOpenProjectIssues(
    str(payload.projectKey),
    str(payload.jql) || undefined,
    50,
  );
  const ranked = rankIssues(issues).slice(0, max);
  return {
    projectKey: str(payload.projectKey).toUpperCase(),
    summary: summarizeRisks(ranked, str(payload.projectKey).toUpperCase()),
    risks: ranked,
  };
}

/** Tool 4 — suggest-owners: evidence-backed owner suggestions (no assignment). */
export async function suggestOwnersTool(payload: ToolPayload): Promise<{
  issueKey: string;
  issue: RiskResult;
  candidates: { displayName: string; recentRelatedIssues: number; openWorkload: number; evidence: string[] }[];
  note: string;
}> {
  if (!str(payload.issueKey)) throw new Error('issueKey is required, e.g. PROJ-123.');
  const issue = await fetchIssue(str(payload.issueKey));
  // History: recent issues in the same project, newest first.
  const { issues: history } = await fetchOpenProjectIssues(issue.projectKey, undefined, 50);
  const relatedIds = [
    ...new Set(
      history.filter((h) => h.assigneeAccountId).map((h) => h.assigneeAccountId as string),
    ),
  ];
  const workload = await fetchOpenWorkload(relatedIds);
  const candidates = suggestOwners(issue, history, workload).map((c) => ({
    displayName: c.displayName,
    recentRelatedIssues: c.recentRelatedIssues,
    openWorkload: c.openWorkload,
    evidence: c.evidence,
  }));
  return {
    issueKey: issue.key,
    issue: scoreIssue(issue),
    candidates,
    note: 'Suggestions only — TriageLens never assigns anyone. Pick a candidate and assign them in Jira.',
  };
}

/** Tool 5 — find-stale-blocked: stale + blocked sweep for stand-up. */
export async function findStaleBlocked(payload: ToolPayload): Promise<{
  projectKey: string;
  staleDays: number;
  stale: RiskResult[];
  blocked: RiskResult[];
}> {
  if (!str(payload.projectKey)) throw new Error('projectKey is required, e.g. PROJ.');
  const days = Math.max(1, Math.floor(num(payload.staleDays, 7)) || 7);
  const { issues } = await fetchOpenProjectIssues(str(payload.projectKey), undefined, 50);
  const ranked = rankIssues(issues, new Date());
  return {
    projectKey: str(payload.projectKey).toUpperCase(),
    staleDays: days,
    stale: ranked.filter((r) => r.daysSinceUpdate >= days),
    blocked: ranked.filter((r) => r.blockedBy.length > 0),
  };
}
