/**
 * TriageLens frontend (UI Kit 2, @forge/react).
 *
 * One resource serves both modules:
 *  - jira:issuePanel  -> context has extension.issue.key: single-issue risk card.
 *  - jira:projectPage -> context has extension.project.key: Sprint Risk Board.
 * If neither is present (e.g. opened directly), the user can type a project
 * or issue key by hand — this also keeps the UI usable in a demo.
 */
import React, { useEffect, useState } from 'react';
import ForgeReconciler, {
  Box,
  Button,
  Heading,
  Inline,
  Label,
  Lozenge,
  SectionMessage,
  Spinner,
  Stack,
  Text,
  Textfield,
} from '@forge/react';
import { invoke, view } from '@forge/bridge';

type Band = 'Critical' | 'High' | 'Medium' | 'Low';

interface Risk {
  key: string;
  summary: string;
  status: string;
  priority: string | null;
  assignee: string | null;
  dueDate: string | null;
  score: number;
  band: Band;
  reasons: string[];
  blockedBy: string[];
  daysSinceUpdate: number;
  overdue: boolean;
}

interface OwnerCandidate {
  displayName: string;
  recentRelatedIssues: number;
  openWorkload: number;
  evidence: string[];
}

const bandAppearance = (band: Band): 'removed' | 'moved' | 'inprogress' | 'success' => {
  if (band === 'Critical') return 'removed';
  if (band === 'High') return 'moved';
  if (band === 'Medium') return 'inprogress';
  return 'success';
};

function RiskCard({ risk }: { risk: Risk }): React.ReactElement {
  return (
    <Box backgroundColor="color.background.neutral.subtle" padding="space.200">
      <Stack space="space.100">
        <Inline space="space.100" alignBlock="center">
          <Text>
            <strong>
              {risk.key} — {risk.score}/100
            </strong>
          </Text>
          <Lozenge appearance={bandAppearance(risk.band)}>{risk.band}</Lozenge>
          {risk.overdue ? <Lozenge appearance="removed">Overdue</Lozenge> : null}
        </Inline>
        <Text>{risk.summary}</Text>
        <Text>
          Status: {risk.status} · Priority: {risk.priority ?? 'unset'} · Owner:{' '}
          {risk.assignee ?? 'unassigned'} · Due: {risk.dueDate ?? 'none'} · Last update:{' '}
          {risk.daysSinceUpdate} day(s) ago
        </Text>
        {risk.blockedBy.length > 0 ? <Text>Blocked by: {risk.blockedBy.join(', ')}</Text> : null}
        <Text>
          <strong>Why this score:</strong>
        </Text>
        {risk.reasons.map((reason) => (
          <Text key={reason}>• {reason}</Text>
        ))}
      </Stack>
    </Box>
  );
}

function App(): React.ReactElement {
  const [mode, setMode] = useState<'loading' | 'issue' | 'board' | 'manual'>('loading');
  const [issueKey, setIssueKey] = useState('');
  const [projectKey, setProjectKey] = useState('');
  const [risk, setRisk] = useState<Risk | null>(null);
  const [risks, setRisks] = useState<Risk[]>([]);
  const [owners, setOwners] = useState<OwnerCandidate[]>([]);
  const [summary, setSummary] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [filter, setFilter] = useState<'All' | Band>('All');

  const loadIssue = async (key: string): Promise<void> => {
    setBusy(true);
    setError('');
    try {
      const result = (await invoke('getIssueRisk', { issueKey: key })) as Risk;
      setRisk(result);
      setOwners([]);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Could not load this issue.');
    } finally {
      setBusy(false);
    }
  };

  const loadBoard = async (project: string): Promise<void> => {
    setBusy(true);
    setError('');
    try {
      const board = (await invoke('listSprintRisks', {
        projectKey: project,
        maxResults: 10,
      })) as { risks: Risk[] };
      setRisks(board.risks);
      const briefing = (await invoke('summarizeSprintRisks', {
        projectKey: project,
        maxResults: 10,
      })) as { summary: string };
      setSummary(briefing.summary);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Could not load this project.');
    } finally {
      setBusy(false);
    }
  };

  const loadOwners = async (): Promise<void> => {
    if (!risk) return;
    setBusy(true);
    setError('');
    try {
      const result = (await invoke('suggestOwners', { issueKey: risk.key })) as {
        candidates: OwnerCandidate[];
      };
      setOwners(result.candidates);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Could not suggest owners.');
    } finally {
      setBusy(false);
    }
  };

  useEffect(() => {
    view
      .getContext()
      .then((ctx) => {
        const ext = (ctx as { extension?: { issue?: { key?: string }; project?: { key?: string } } })
          .extension;
        if (ext?.issue?.key) {
          setIssueKey(ext.issue.key);
          setMode('issue');
          void loadIssue(ext.issue.key);
        } else if (ext?.project?.key) {
          setProjectKey(ext.project.key);
          setMode('board');
          void loadBoard(ext.project.key);
        } else {
          setMode('manual');
        }
      })
      .catch(() => setMode('manual'));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const visibleRisks = filter === 'All' ? risks : risks.filter((r) => r.band === filter);

  return (
    <Stack space="space.200">
      <Heading size="medium">TriageLens — Sprint Risk Triage</Heading>
      <Text>
        Deterministic, explainable risk scores for Jira issues. No issue is ever modified — every
        tool is read-only.
      </Text>
      {error ? (
        <SectionMessage title="Something went wrong" appearance="error">
          <Text>{error}</Text>
        </SectionMessage>
      ) : null}
      {busy ? <Spinner size="medium" label="Loading…" /> : null}

      {mode === 'manual' ? (
        <Stack space="space.100">
          <Label labelFor="issue-key">Issue key (for a single risk card)</Label>
          <Textfield
            id="issue-key"
            value={issueKey}
            onChange={(e) => setIssueKey(e.target.value)}
            placeholder="PROJ-123"
          />
          <Button
            appearance="primary"
            onClick={() => {
              setMode('issue');
              void loadIssue(issueKey);
            }}
            isDisabled={!issueKey.trim()}
          >
            Show issue risk
          </Button>
          <Label labelFor="project-key">Project key (for the Sprint Risk Board)</Label>
          <Textfield
            id="project-key"
            value={projectKey}
            onChange={(e) => setProjectKey(e.target.value)}
            placeholder="PROJ"
          />
          <Button
            appearance="primary"
            onClick={() => {
              setMode('board');
              void loadBoard(projectKey);
            }}
            isDisabled={!projectKey.trim()}
          >
            Show Sprint Risk Board
          </Button>
        </Stack>
      ) : null}

      {mode === 'issue' && risk ? (
        <Stack space="space.100">
          <RiskCard risk={risk} />
          <Button appearance="default" onClick={() => void loadOwners()}>
            Suggest owners for this issue
          </Button>
          {owners.length > 0 ? (
            <Stack space="space.100">
              <Text>
                <strong>Suggested owners (suggestions only — nobody is assigned):</strong>
              </Text>
              {owners.map((o) => (
                <Box
                  key={o.displayName}
                  backgroundColor="color.background.neutral.subtle"
                  padding="space.100"
                >
                  <Text>
                    <strong>{o.displayName}</strong> — {o.recentRelatedIssues} recent related
                    issue(s), {o.openWorkload} open issue(s) now.
                  </Text>
                  {o.evidence.map((e) => (
                    <Text key={e}>• {e}</Text>
                  ))}
                </Box>
              ))}
            </Stack>
          ) : null}
        </Stack>
      ) : null}

      {mode === 'board' ? (
        <Stack space="space.100">
          <Inline space="space.100">
            <Button
              appearance="primary"
              onClick={() => void loadBoard(projectKey)}
              isDisabled={!projectKey.trim()}
            >
              Refresh board
            </Button>
            {(['All', 'Critical', 'High', 'Medium', 'Low'] as const).map((f) => (
              <Button
                key={f}
                appearance={filter === f ? 'primary' : 'default'}
                onClick={() => setFilter(f)}
              >
                {f}
              </Button>
            ))}
          </Inline>
          {summary ? (
            <SectionMessage title="Sprint briefing" appearance="information">
              <Text>{summary}</Text>
            </SectionMessage>
          ) : null}
          {visibleRisks.length === 0 && !busy ? (
            <Text>No open issues match this filter. Ship with confidence.</Text>
          ) : null}
          {visibleRisks.map((r) => (
            <RiskCard key={r.key} risk={r} />
          ))}
        </Stack>
      ) : null}
    </Stack>
  );
}

ForgeReconciler.render(
  <React.StrictMode>
    <App />
  </React.StrictMode>,
);
