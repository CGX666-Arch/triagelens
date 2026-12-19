/**
 * Jira Cloud REST access for TriageLens, via @forge/api (asApp).
 *
 * All calls are read-only GETs. The app only needs `read:jira-work` and
 * `read:jira-user` scopes. Uses the current Jira Cloud v3 endpoints:
 *   GET /rest/api/3/issue/{key}
 *   GET /rest/api/3/search/jql?jql=...
 *
 * NOTE: `route` is a template tag — each URL is written as a literal with
 * interpolations so Forge encodes the interpolated values correctly.
 */
import api, { route } from '@forge/api';
import { parseJiraIssue, type IssueFacts } from './risk';

export const ISSUE_FIELDS =
  'summary,status,priority,assignee,duedate,updated,created,issuetype,labels,components,issuelinks,project';

interface ForgeFetchResponse {
  ok: boolean;
  status: number;
  text: () => Promise<string>;
  json: () => Promise<unknown>;
}

async function fetchJson(res: ForgeFetchResponse, what: string): Promise<Record<string, unknown>> {
  if (!res.ok) {
    const body = await res.text();
    throw new Error(`Jira request failed (${res.status}) while fetching ${what}: ${body.slice(0, 300)}`);
  }
  return (await res.json()) as Record<string, unknown>;
}

/** Fetch one issue by key and normalize it. */
export async function fetchIssue(issueKey: string): Promise<IssueFacts> {
  const key = issueKey.trim().toUpperCase();
  if (!/^[A-Z][A-Z0-9]+-\d+$/.test(key)) {
    throw new Error(`Invalid issue key: "${issueKey}". Expected format like PROJ-123.`);
  }
  const res = await api
    .asApp()
    .requestJira(route`/rest/api/3/issue/${key}?fields=${ISSUE_FIELDS}`);
  return parseJiraIssue(await fetchJson(res, `issue ${key}`));
}

export interface SearchResult {
  issues: IssueFacts[];
  total: number;
}

/** Run a JQL search and normalize the issues. */
export async function searchIssues(jql: string, maxResults = 50): Promise<SearchResult> {
  const capped = Math.max(1, Math.min(100, Math.floor(maxResults) || 50));
  const fields = ISSUE_FIELDS;
  const res = await api
    .asApp()
    .requestJira(
      route`/rest/api/3/search/jql?jql=${jql}&fields=${fields}&maxResults=${capped}`,
    );
  const raw = await fetchJson(res, 'JQL search');
  const list = Array.isArray(raw.issues) ? (raw.issues as Record<string, unknown>[]) : [];
  return { issues: list.map(parseJiraIssue), total: Number(raw.total ?? list.length) };
}

/** Open issues in a project, optionally narrowed by extra JQL. */
export async function fetchOpenProjectIssues(
  projectKey: string,
  extraJql?: string,
  maxResults = 50,
): Promise<SearchResult> {
  const project = projectKey.trim().toUpperCase();
  if (!/^[A-Z][A-Z0-9]+$/.test(project)) {
    throw new Error(`Invalid project key: "${projectKey}". Expected format like PROJ.`);
  }
  let jql = `project = ${project} AND statusCategory != Done ORDER BY updated DESC`;
  if (extraJql && extraJql.trim()) {
    jql = `project = ${project} AND statusCategory != Done AND (${extraJql.trim()}) ORDER BY updated DESC`;
  }
  return searchIssues(jql, maxResults);
}

/**
 * Count open issues per assignee for a set of account ids, with a single JQL
 * query (avoids one request per candidate).
 */
export async function fetchOpenWorkload(accountIds: string[]): Promise<Map<string, number>> {
  const workload = new Map<string, number>();
  const ids = [...new Set(accountIds)].filter(Boolean);
  if (ids.length === 0) return workload;
  const quoted = ids.map((id) => `"${id.replace(/"/g, '')}"`).join(', ');
  const { issues } = await searchIssues(
    `assignee in (${quoted}) AND statusCategory != Done`,
    100,
  );
  for (const issue of issues) {
    if (!issue.assigneeAccountId) continue;
    workload.set(issue.assigneeAccountId, (workload.get(issue.assigneeAccountId) ?? 0) + 1);
  }
  return workload;
}
