/**
 * Unit tests for the TriageLens risk engine (src/risk.ts).
 * Pure logic — runs offline with `node --test test/` (Node 24 strips types).
 */
import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import {
  bandFor,
  parseJiraIssue,
  rankIssues,
  scoreIssue,
  suggestOwners,
  summarizeRisks,
} from '../src/risk.ts';

const __dirname = dirname(fileURLToPath(import.meta.url));
const NOW = new Date('2026-12-06T12:00:00.000Z');
const issues = JSON.parse(readFileSync(join(__dirname, 'fixtures/issues.json'), 'utf8'));
const byKey = Object.fromEntries(issues.map((i) => [i.key, i]));

describe('bandFor', () => {
  it('maps scores to bands at the documented thresholds', () => {
    assert.equal(bandFor(100), 'Critical');
    assert.equal(bandFor(70), 'Critical');
    assert.equal(bandFor(69), 'High');
    assert.equal(bandFor(50), 'High');
    assert.equal(bandFor(49), 'Medium');
    assert.equal(bandFor(30), 'Medium');
    assert.equal(bandFor(29), 'Low');
    assert.equal(bandFor(0), 'Low');
  });
});

describe('scoreIssue', () => {
  it('scores the worst issue Critical with every reason listed', () => {
    const r = scoreIssue(byKey['DEMO-101'], NOW);
    assert.equal(r.score, 97);
    assert.equal(r.band, 'Critical');
    assert.equal(r.overdue, true);
    assert.equal(r.daysSinceUpdate, 16);
    assert.deepEqual(r.blockedBy, ['DEMO-104']);
    // every contribution is explained
    assert.equal(r.reasons.length, r.contributions.length);
    assert.ok(r.reasons.join(' ').includes('Overdue by 5 day(s)'));
    assert.ok(r.reasons.join(' ').includes('Blocked by DEMO-104'));
  });

  it('scores a stale high-priority story Medium', () => {
    const r = scoreIssue(byKey['DEMO-102'], NOW);
    assert.equal(r.score, 39);
    assert.equal(r.band, 'Medium');
  });

  it('scores a fresh low-risk task Low', () => {
    const r = scoreIssue(byKey['DEMO-103'], NOW);
    assert.equal(r.score, 18);
    assert.equal(r.band, 'Low');
  });

  it('treats the 30-point band edge as Medium', () => {
    assert.equal(scoreIssue(byKey['DEMO-104'], NOW).score, 30);
    assert.equal(scoreIssue(byKey['DEMO-104'], NOW).band, 'Medium');
  });

  it('never exceeds 100', () => {
    const worst = { ...byKey['DEMO-101'], priority: 'Highest', updated: '2026-01-01T00:00:00.000Z' };
    assert.ok(scoreIssue(worst, NOW).score <= 100);
  });
});

describe('rankIssues', () => {
  it('ranks highest first, breaks ties by key, and drops Done issues', () => {
    const ranked = rankIssues(issues, NOW);
    assert.deepEqual(
      ranked.map((r) => r.key),
      ['DEMO-101', 'DEMO-102', 'DEMO-105', 'DEMO-104', 'DEMO-103'],
    );
    assert.ok(!ranked.some((r) => r.key === 'DEMO-106'));
  });
});

describe('summarizeRisks', () => {
  it('produces a briefing naming the top risk and the focus', () => {
    const text = summarizeRisks(rankIssues(issues, NOW), 'DEMO');
    assert.ok(text.includes('1 Critical, 0 High, 3 Medium, 1 Low'));
    assert.ok(text.includes('DEMO-101 (97/100, Critical)'));
    assert.ok(text.includes('Focus next: DEMO-101'));
    assert.ok(text.includes('no owner'));
  });

  it('handles an empty sprint plainly', () => {
    assert.ok(summarizeRisks([], 'DEMO').includes('No open issues'));
  });
});

describe('suggestOwners', () => {
  it('prefers relevant experience but penalises heavy open load', () => {
    const history = [
      byKey['DEMO-104'], // Carol, payments
      byKey['DEMO-102'], // Alice, checkout (different component — ignored)
      { ...byKey['DEMO-104'], key: 'DEMO-107', assignee: 'Alice Chen', assigneeAccountId: 'alice-1' },
      { ...byKey['DEMO-104'], key: 'DEMO-108', assignee: 'Alice Chen', assigneeAccountId: 'alice-1' },
    ];
    const workload = new Map([
      ['alice-1', 5],
      ['carol-1', 1],
    ]);
    const candidates = suggestOwners(byKey['DEMO-101'], history, workload);
    // Carol: 1*2 - 1*3 = -1 beats Alice: 5*2 - 2*3 = 4, despite fewer related issues.
    assert.equal(candidates[0].displayName, 'Carol Wang');
    assert.equal(candidates[1].displayName, 'Alice Chen');
    assert.ok(candidates[0].evidence.join(' ').includes('1 recent issue'));
  });

  it('returns no candidates when nobody worked on the components', () => {
    assert.deepEqual(suggestOwners(byKey['DEMO-101'], [], new Map()), []);
  });
});

describe('parseJiraIssue', () => {
  it('normalizes a raw Jira Cloud REST issue, including blockers', () => {
    const raw = {
      key: 'PROJ-9',
      fields: {
        summary: 'Login fails on SSO',
        status: { name: 'In Progress', statusCategory: { name: 'In Progress', key: 'indeterminate' } },
        priority: { name: 'High' },
        issuetype: { name: 'Bug' },
        assignee: { displayName: 'Dana', accountId: 'dana-1' },
        duedate: '2026-12-09',
        updated: '2026-12-05T10:00:00.000Z',
        created: '2026-12-01T10:00:00.000Z',
        labels: ['sso'],
        components: [{ name: 'auth' }],
        project: { key: 'PROJ' },
        issuelinks: [
          {
            type: { name: 'Blocks' },
            inwardIssue: {
              key: 'PROJ-8',
              fields: { status: { statusCategory: { key: 'new' } } },
            },
          },
        ],
      },
    };
    const issue = parseJiraIssue(raw);
    assert.equal(issue.key, 'PROJ-9');
    assert.equal(issue.priority, 'High');
    assert.equal(issue.assignee, 'Dana');
    assert.deepEqual(issue.blockedBy, ['PROJ-8']);
    assert.deepEqual(issue.components, ['auth']);
  });
});
