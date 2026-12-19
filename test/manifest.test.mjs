/**
 * Manifest contract tests — the limits Forge enforces for rovo:mcp / rovo:skill
 * apps (see developer.atlassian.com rovo-mcp + rovo-skill reference).
 * Runs offline with `node --test test/`; needs the `yaml` package (devDependency).
 */
import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import { parse as parseYaml } from 'yaml';

const __dirname = dirname(fileURLToPath(import.meta.url));
const root = join(__dirname, '..');
const manifest = parseYaml(readFileSync(join(root, 'manifest.yml'), 'utf8'));

describe('manifest.yml', () => {
  it('declares the Jira UI modules', () => {
    assert.ok(manifest.modules['jira:issuePanel']?.length >= 1);
    assert.ok(manifest.modules['jira:projectPage']?.length >= 1);
  });

  it('declares rovo:mcp with a name of 30 chars or fewer and at most 50 tools', () => {
    const mcp = manifest.modules['rovo:mcp'];
    assert.equal(mcp.length, 1);
    assert.ok(mcp[0].name.length <= 30, `MCP name too long: ${mcp[0].name}`);
    assert.ok(mcp[0].tools.length >= 1 && mcp[0].tools.length <= 50);
  });

  it('declares rovo:skill whose SKILL.md exists and whose name matches its directory', () => {
    const skills = manifest.modules['rovo:skill'];
    assert.equal(skills.length, 1);
    for (const skill of skills) {
      const dir = join(root, skill.source.dir);
      const skillMd = readFileSync(join(dir, 'SKILL.md'), 'utf8');
      const frontmatter = skillMd.match(/^---\n([\s\S]*?)\n---/);
      assert.ok(frontmatter, 'SKILL.md must start with YAML frontmatter');
      const name = frontmatter[1].match(/^name:\s*(.+)$/m)?.[1].trim();
      assert.ok(name, 'SKILL.md frontmatter must declare a name');
      assert.equal(name, skill.source.dir.split('/').pop(), 'skill name must match its directory');
      assert.ok(name.length <= 55, 'skill name must be 55 chars or fewer');
      assert.ok(existsSync(join(dir, 'SKILL.md')));
      // Agent Skills spec: allowed-tools is space-separated, never comma-separated.
      const allowedTools = frontmatter[1].match(/^allowed-tools:\s*(.+)$/m)?.[1].trim() ?? '';
      assert.ok(!allowedTools.includes(','), 'allowed-tools must be space-separated, not comma-separated');
      assert.deepEqual(
        allowedTools.split(/\s+/).sort(),
        manifest.modules['rovo:skill'][0].dependencies.tools.slice().sort(),
        'allowed-tools must list exactly the skill dependency tools',
      );
    }
  });

  it('has app.rovo discovery metadata within the enforced limits', () => {
    const rovo = manifest.app.rovo;
    assert.ok(rovo, 'app.rovo is required for rovo:mcp / rovo:skill apps from 5 Jan 2027');
    assert.ok(rovo.tag.length <= 8, `tag too long: ${rovo.tag}`);
    assert.ok(rovo.description.length <= 100, 'description must be 100 chars or fewer');
    const keywordTotal = rovo.keywords.join('').length;
    assert.ok(keywordTotal <= 50, `keywords combined length ${keywordTotal} exceeds 50`);
  });

  it('every MCP tool and skill dependency refers to a real action module', () => {
    const actions = new Set((manifest.modules.action ?? []).map((a) => a.key));
    for (const tool of manifest.modules['rovo:mcp'][0].tools) {
      assert.ok(actions.has(tool), `MCP tool ${tool} has no action module`);
    }
    for (const dep of manifest.modules['rovo:skill'][0].dependencies.tools) {
      assert.ok(actions.has(dep), `skill dependency ${dep} has no action module`);
    }
  });

  it('every action is read-only (actionVerb GET) and backed by a direct tools.* export', () => {
    const functions = new Map(
      (manifest.modules.function ?? []).map((f) => [f.key, f.handler]),
    );
    assert.ok(functions.has('resolver'), 'UI resolver function module must exist');
    for (const action of manifest.modules.action) {
      assert.equal(action.actionVerb, 'GET', `${action.key} must be read-only`);
      assert.ok(functions.has(action.function), `${action.key} references unknown function ${action.function}`);
      // Rovo/MCP actions must resolve to a direct named export, not the UI Resolver.
      assert.match(
        String(functions.get(action.function)),
        /^tools\.\w+$/,
        `${action.key} must be backed by a direct tools.* export`,
      );
      assert.ok(action.inputs?.issueKey || action.inputs?.projectKey, `${action.key} needs an input`);
    }
  });

  it('uses the nodejs24.x runtime and only read scopes', () => {
    assert.equal(manifest.app.runtime.name, 'nodejs24.x');
    for (const scope of manifest.permissions.scopes) {
      assert.ok(scope.startsWith('read:'), `unexpected non-read scope: ${scope}`);
    }
  });

  it('has a well-formed app id (placeholder until `forge register` replaces it)', () => {
    assert.match(
      String(manifest.app.id),
      /^ari:cloud:ecosystem::app\/[0-9a-f-]{36}$/,
      'app id must be a valid Forge app ARI',
    );
  });
});
