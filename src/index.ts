/**
 * TriageLens UI resolver — backs the jira:issuePanel and jira:projectPage
 * modules via `invoke('camelCaseName', payload)` from src/frontend/index.tsx.
 *
 * This is the ONLY place the Resolver class is used: Forge routes Rovo/MCP
 * actions to direct named exports in src/tools.ts, not through a Resolver.
 * Each definition below is a thin wrapper around the same tool function the
 * MCP actions call, so the UI and the agents always agree.
 */
import Resolver from '@forge/resolver';
import {
  findStaleBlocked,
  getIssueRisk,
  listSprintRisks,
  suggestOwnersTool,
  summarizeSprintRisks,
  type ToolPayload,
} from './tools';

const resolver = new Resolver();

function payloadOf(req: unknown): ToolPayload {
  const r = (req ?? {}) as { payload?: unknown };
  if (r.payload && typeof r.payload === 'object') return r.payload as ToolPayload;
  if (typeof req === 'object' && req !== null) return req as ToolPayload;
  return {};
}

resolver.define('getIssueRisk', (req: unknown) => getIssueRisk(payloadOf(req)));
resolver.define('listSprintRisks', (req: unknown) => listSprintRisks(payloadOf(req)));
resolver.define('summarizeSprintRisks', (req: unknown) => summarizeSprintRisks(payloadOf(req)));
resolver.define('suggestOwners', (req: unknown) => suggestOwnersTool(payloadOf(req)));
resolver.define('findStaleBlocked', (req: unknown) => findStaleBlocked(payloadOf(req)));

export const handler = resolver.getDefinitions();
