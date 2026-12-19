/**
 * TriageLens risk engine — deterministic, explainable, zero-dependency.
 *
 * Scores a Jira issue's delivery risk from 0-100. Every point is explained
 * by a human-readable reason, so an agent (or a human in the issue panel)
 * can show *why* an issue is risky instead of just asserting a number.
 *
 * The engine is pure TypeScript with no Forge imports, so it is unit-tested
 * offline (test/risk.test.mjs) and reused by the MCP tools, the UI resolver
 * and the local demo harness without a live Jira site.
 */

export interface IssueFacts {
  key: string;
  summary: string;
  status: string;
  statusCategory: string; // e.g. "To Do" | "In Progress" | "Done"
  priority: string | null; // Highest | High | Medium | Low | Lowest | null
  issueType: string; // Bug | Story | Task | Epic | Sub-task | ...
  assignee: string | null; // display name
  assigneeAccountId: string | null;
  dueDate: string | null; // YYYY-MM-DD
  updated: string; // ISO date-time
  created: string; // ISO date-time
  labels: string[];
  components: string[];
  /** Keys of open issues that block this issue ("is blocked by"). */
  blockedBy: string[];
  /** Keys of open issues this issue blocks. */
  blocks: string[];
  projectKey: string;
}

export interface RiskContribution {
  points: number;
  reason: string;
}

export type RiskBand = 'Critical' | 'High' | 'Medium' | 'Low';

export interface RiskResult {
  key: string;
  summary: string;
  status: string;
  priority: string | null;
  assignee: string | null;
  dueDate: string | null;
  score: number;
  band: RiskBand;
  contributions: RiskContribution[];
  /** Flat list of the reasons, in scoring order. */
  reasons: string[];
  blockedBy: string[];
  daysSinceUpdate: number;
  overdue: boolean;
}

export interface OwnerCandidate {
  accountId: string;
  displayName: string;
  /** Issues in the same project/components this person recently worked on. */
  recentRelatedIssues: number;
  /** Open issues currently assigned to this person (their load). */
  openWorkload: number;
  /** Lower is better: load minus related-experience bonus. */
  score: number;
  evidence: string[];
}

export const BAND_THRESHOLDS = { critical: 70, high: 50, medium: 30 } as const;

export function bandFor(score: number): RiskBand {
  if (score >= BAND_THRESHOLDS.critical) return 'Critical';
  if (score >= BAND_THRESHOLDS.high) return 'High';
  if (score >= BAND_THRESHOLDS.medium) return 'Medium';
  return 'Low';
}

/** Whole days between two dates (date-only comparison, UTC). */
export function daysBetween(fromIso: string, to: Date): number {
  const from = new Date(fromIso).getTime();
  const msPerDay = 1000 * 60 * 60 * 24;
  return Math.max(0, Math.floor((to.getTime() - from) / msPerDay));
}

function daysUntilDue(dueDate: string, now: Date): number {
  const due = new Date(`${dueDate}T00:00:00Z`).getTime();
  const today = Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate());
  return Math.floor((due - today) / (1000 * 60 * 60 * 24));
}

/**
 * Score one issue. `now` is injectable so tests and the demo are deterministic.
 */
export function scoreIssue(issue: IssueFacts, now: Date = new Date()): RiskResult {
  const contributions: RiskContribution[] = [];
  const add = (points: number, reason: string): void => {
    if (points > 0) contributions.push({ points, reason });
  };

  // 1. Priority — the strongest single signal (max 30).
  const priorityPoints: Record<string, number> = {
    Highest: 30,
    High: 22,
    Medium: 12,
    Low: 4,
    Lowest: 2,
  };
  const pPoints = issue.priority ? (priorityPoints[issue.priority] ?? 8) : 8;
  add(pPoints, `Priority ${issue.priority ?? 'unset'} (+${pPoints})`);

  // 2. Staleness — untouched work drifts (max 20).
  const staleDays = daysBetween(issue.updated, now);
  if (staleDays >= 14) add(20, `No update for ${staleDays} days (+20)`);
  else if (staleDays >= 7) add(12, `No update for ${staleDays} days (+12)`);
  else if (staleDays >= 3) add(6, `No update for ${staleDays} days (+6)`);

  // 3. Due date — overdue hurts most; due within 2 days is a warning.
  let overdue = false;
  if (issue.dueDate) {
    const remaining = daysUntilDue(issue.dueDate, now);
    if (remaining < 0) {
      overdue = true;
      add(15, `Overdue by ${-remaining} day(s) (due ${issue.dueDate}) (+15)`);
    } else if (remaining <= 2) {
      add(6, `Due in ${remaining} day(s) (${issue.dueDate}) (+6)`);
    }
  } else if (issue.priority === 'Highest' || issue.priority === 'High') {
    add(5, 'High-priority issue has no due date (+5)');
  }

  // 4. Ownership — nobody owning it is a risk by itself.
  if (!issue.assignee) add(10, 'Unassigned (+10)');

  // 5. Blockers — blocked work cannot move.
  if (issue.blockedBy.length > 0) {
    add(12, `Blocked by ${issue.blockedBy.join(', ')} (+12)`);
  }

  // 6. Issue type — bugs in flight are riskier than planned stories.
  if (issue.issueType === 'Bug') add(5, 'Bug (+5)');
  if (issue.issueType === 'Incident') add(8, 'Incident (+8)');

  // 7. Age — old and still open means it keeps slipping.
  const ageDays = daysBetween(issue.created, now);
  if (ageDays > 30 && issue.statusCategory !== 'Done') {
    add(5, `Open for ${ageDays} days (+5)`);
  }

  const score = Math.min(100, contributions.reduce((sum, c) => sum + c.points, 0));
  return {
    key: issue.key,
    summary: issue.summary,
    status: issue.status,
    priority: issue.priority,
    assignee: issue.assignee,
    dueDate: issue.dueDate,
    score,
    band: bandFor(score),
    contributions,
    reasons: contributions.map((c) => c.reason),
    blockedBy: issue.blockedBy,
    daysSinceUpdate: staleDays,
    overdue,
  };
}

/** Score and rank issues, highest risk first. */
export function rankIssues(issues: IssueFacts[], now: Date = new Date()): RiskResult[] {
  return issues
    .filter((i) => i.statusCategory !== 'Done')
    .map((i) => scoreIssue(i, now))
    .sort((a, b) => b.score - a.score || a.key.localeCompare(b.key));
}

/** Plain-language sprint briefing from a ranked list. */
export function summarizeRisks(ranked: RiskResult[], projectKey: string): string {
  if (ranked.length === 0) {
    return `No open issues found in project ${projectKey}. Nothing is at risk right now.`;
  }
  const counts: Record<RiskBand, number> = { Critical: 0, High: 0, Medium: 0, Low: 0 };
  for (const r of ranked) counts[r.band] += 1;
  const lines: string[] = [
    `Sprint risk briefing for ${projectKey}: ${ranked.length} open issue(s) — ` +
      `${counts.Critical} Critical, ${counts.High} High, ${counts.Medium} Medium, ${counts.Low} Low.`,
  ];
  const top = ranked.slice(0, 3);
  lines.push('Top risks:');
  top.forEach((r, i) => {
    lines.push(
      `${i + 1}. ${r.key} (${r.score}/100, ${r.band}) — ${r.summary}. ` +
        `Why: ${r.reasons.join('; ')}.`,
    );
  });
  const critical = ranked.filter((r) => r.band === 'Critical');
  if (critical.length > 0) {
    lines.push(
      `Focus next: ${critical.map((r) => r.key).join(', ')} — unblock or reassign these first.`,
    );
  } else if (ranked[0]) {
    lines.push(`Focus next: ${ranked[0].key} (${ranked[0].band}, ${ranked[0].score}/100).`);
  }
  const unassigned = ranked.filter((r) => !r.assignee && r.band !== 'Low').length;
  if (unassigned > 0) {
    lines.push(`${unassigned} higher-risk issue(s) have no owner — run suggest-owners on them.`);
  }
  return lines.join('\n');
}

/**
 * Suggest owners from history. Pure function so it is testable offline.
 *
 * `history` = recently updated issues in the same project (any status).
 * A candidate scores well when they recently worked on issues sharing this
 * issue's components, and badly when they already carry a lot of open work.
 * Score = openWorkload * 2 - recentRelatedIssues * 3 (lower is better).
 */
export function suggestOwners(
  issue: IssueFacts,
  history: IssueFacts[],
  openWorkloadByAccount: Map<string, number>,
): OwnerCandidate[] {
  const related = new Map<string, { displayName: string; count: number }>();
  for (const h of history) {
    if (h.key === issue.key || !h.assigneeAccountId || !h.assignee) continue;
    const sharesComponent =
      issue.components.length === 0 ||
      h.components.some((c) => issue.components.includes(c));
    if (!sharesComponent) continue;
    const entry = related.get(h.assigneeAccountId) ?? { displayName: h.assignee, count: 0 };
    entry.count += 1;
    related.set(h.assigneeAccountId, entry);
  }
  const candidates: OwnerCandidate[] = [];
  for (const [accountId, entry] of related) {
    const openWorkload = openWorkloadByAccount.get(accountId) ?? 0;
    const score = openWorkload * 2 - entry.count * 3;
    const evidence: string[] = [
      `Worked on ${entry.count} recent issue(s) in the same component(s) (${issue.components.join(', ') || 'project-wide'}).`,
      `Currently carries ${openWorkload} open issue(s).`,
    ];
    candidates.push({ accountId, displayName: entry.displayName, recentRelatedIssues: entry.count, openWorkload, score, evidence });
  }
  candidates.sort((a, b) => a.score - b.score || b.recentRelatedIssues - a.recentRelatedIssues);
  return candidates.slice(0, 3);
}

/** Normalize one raw Jira Cloud REST issue into IssueFacts. */
export function parseJiraIssue(raw: Record<string, unknown>): IssueFacts {
  const fields = (raw.fields ?? {}) as Record<string, unknown>;
  const status = (fields.status ?? {}) as Record<string, unknown>;
  const statusCategory = (status.statusCategory ?? {}) as Record<string, unknown>;
  const priority = (fields.priority ?? null) as Record<string, unknown> | null;
  const issueType = (fields.issuetype ?? {}) as Record<string, unknown>;
  const assignee = (fields.assignee ?? null) as Record<string, unknown> | null;
  const project = (fields.project ?? {}) as Record<string, unknown>;
  const links = Array.isArray(fields.issuelinks) ? (fields.issuelinks as Record<string, unknown>[]) : [];
  const blockedBy: string[] = [];
  const blocks: string[] = [];
  for (const link of links) {
    const type = (link.type ?? {}) as Record<string, unknown>;
    const typeName = String(type.name ?? '');
    const outward = (link.outwardIssue ?? null) as Record<string, unknown> | null;
    const inward = (link.inwardIssue ?? null) as Record<string, unknown> | null;
    const linkedStatus = (raw2: Record<string, unknown> | null): string => {
      if (!raw2) return '';
      const f = (raw2.fields ?? {}) as Record<string, unknown>;
      const s = (f.status ?? {}) as Record<string, unknown>;
      const sc = (s.statusCategory ?? {}) as Record<string, unknown>;
      return String(sc.key ?? '');
    };
    // "Blocks" outward from this issue means this issue blocks the other one.
    // "is blocked by" inward means the other issue blocks this one.
    if (outward && typeName === 'Blocks' && linkedStatus(outward) !== 'done') {
      blocks.push(String(outward.key ?? ''));
    }
    if (inward && typeName === 'Blocks' && linkedStatus(inward) !== 'done') {
      blockedBy.push(String(inward.key ?? ''));
    }
    // Some sites name the link type "is blocked by" on the outward side.
    if (outward && /blocked by/i.test(typeName) && linkedStatus(outward) !== 'done') {
      blockedBy.push(String(outward.key ?? ''));
    }
  }
  const str = (v: unknown): string => (typeof v === 'string' ? v : '');
  const strOrNull = (v: unknown): string | null => (typeof v === 'string' ? v : null);
  return {
    key: String(raw.key ?? ''),
    summary: str(fields.summary),
    status: str(status.name),
    statusCategory: str(statusCategory.name),
    priority: priority ? strOrNull(priority.name) : null,
    issueType: str(issueType.name),
    assignee: assignee ? strOrNull(assignee.displayName) : null,
    assigneeAccountId: assignee ? strOrNull(assignee.accountId) : null,
    dueDate: strOrNull(fields.duedate),
    updated: str(fields.updated),
    created: str(fields.created),
    labels: Array.isArray(fields.labels) ? (fields.labels as string[]) : [],
    components: Array.isArray(fields.components)
      ? (fields.components as Record<string, unknown>[]).map((c) => str(c.name)).filter(Boolean)
      : [],
    blockedBy: [...new Set(blockedBy)].filter(Boolean),
    blocks: [...new Set(blocks)].filter(Boolean),
    projectKey: str(project.key),
  };
}
