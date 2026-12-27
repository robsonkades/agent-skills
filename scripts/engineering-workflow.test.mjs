import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { posix } from 'node:path';
import { test } from 'node:test';
import { fileURLToPath, URL } from 'node:url';
import { decodeText, validateDirectory } from '@jvm-expert/core';
import { NodeFileSystem, NodeHasher } from '@jvm-expert/node';
import { LocalRegistry } from '@jvm-expert/registry';
import { createValidationContext } from '../packages/cli/dist/container.js';

const migration = new URL('../docs/engineering-workflow.md', import.meta.url);
const formerNames = [
  'clean-delivery-workflow',
  'coding-agent-discipline',
  'debugging',
  'collaborative-feature-definition',
  'feature-engineering',
  'requirements-and-acceptance',
  'feature-discovery',
  'feature-context-analysis',
  'feature-requirement-clarification',
  'feature-scope-analysis',
  'feature-architecture-analysis',
  'feature-risk-analysis',
  'feature-solution-analysis',
  'feature-feasibility-experiment',
  'feature-decision-analysis',
  'feature-contract-definition',
  'feature-decomposition',
  'estimation-under-uncertainty',
  'feature-implementation-plan',
  'feature-readiness-review',
  'feature-execution',
  'feature-progress-tracking',
  'code-review',
  'engineering-communication',
  'skill-engineering',
];

function assertTarget(files, link, source) {
  const [path, anchor] = link.split('#');
  assert.ok(files.has(path), `${source} points to missing ${path}`);
  if (!anchor) return;
  const headings = [...decodeText(files.get(path)).matchAll(/^#+ +(.+)$/gm)];
  const matches = headings.filter(
    ([, title]) => title.trim().toLowerCase().replaceAll(' ', '-') === anchor,
  );
  assert.equal(matches.length, 1, `${source} needs a unique heading at ${link}`);
}

function assertRoutes(files, name, expectedCount) {
  assert.deepEqual(
    [...files.keys()].filter((path) => posix.basename(path) === 'SKILL.md'),
    ['SKILL.md'],
  );
  const root = decodeText(files.get('SKILL.md'));
  const rows = [
    ...root.matchAll(
      /^\| +([^|\n]+?) +\| +\[[^\]]+\]\((references\/[^)]+\.md)\) +\| +([^|\n]+?) +\|/gm,
    ),
  ];
  const targets = rows.map(([, condition, path, before]) => {
    assert.ok(condition.trim() && before.trim(), `Missing trigger or deadline for ${path}`);
    return path;
  });
  assert.equal(targets.length, expectedCount, name);
  assert.deepEqual(
    targets.sort(),
    [...files.keys()].filter((path) => path.startsWith('references/')).sort(),
  );
  for (const [path, bytes] of files) {
    if (!path.endsWith('.md')) continue;
    const references =
      /\]\((?!<?https?:|#)([^)]+)\)|`((?:references|assets|scripts|examples)\/[^`]+)`|^\[[^\]\n]+\]: +(?!<?https?:)(\S+)/gm;
    for (const [, relative, absolute, definition] of decodeText(bytes).matchAll(references)) {
      assertTarget(
        files,
        absolute ?? posix.join(posix.dirname(path), relative ?? definition),
        path,
      );
    }
  }
}

test('registry search ranks the owner above a neighbor mentioning the task as an exclusion', async () => {
  const registry = new LocalRegistry({
    name: 'official',
    root: fileURLToPath(new URL('../', import.meta.url)),
    fs: new NodeFileSystem(),
    hasher: new NodeHasher(),
  });
  for (const [text, owner] of [
    ['skill authoring', 'skill-engineering'],
    ['skill review', 'skill-engineering'],
    ['skill engineering', 'skill-engineering'],
    ['code review', 'engineering-workflow'],
    ['software delivery', 'engineering-workflow'],
  ]) {
    const results = await registry.search({ text, limit: 1 });
    assert.equal(results[0]?.name, owner, text);
  }
});

for (const [name, count] of [
  ['engineering-workflow', 10],
  ['skill-engineering', 3],
]) {
  test(`${name} ships one entrypoint with mandatory routes and resolves its legacy names`, async () => {
    const context = createValidationContext();
    const directory = fileURLToPath(new URL(`../skills/${name}/`, import.meta.url));
    const { issues, pkg } = await validateDirectory(context, directory, { strict: true });
    assert.deepEqual(issues, []);
    assert.deepEqual(pkg.manifest.dependencies, []);
    const files = new Map(pkg.files.map(({ path, bytes }) => [path, bytes]));
    const doc = await readFile(migration, 'utf8');
    const routes = [
      ...doc.matchAll(
        /^\| `([\w-]+)` +\| +\[[^\]]+\]\(\.\.\/skills\/([\w-]+)\/([\w./-]+\.md#[\w-]+)\)/gm,
      ),
    ];
    assert.deepEqual(routes.map(([, old]) => old).sort(), [...formerNames].sort());
    assert.equal(
      new Set(routes.map(([, , owner, target]) => owner + '/' + target)).size,
      formerNames.length,
    );
    const adapters = [...context.agents.all()];
    assert.deepEqual(adapters.map(({ id }) => id).sort(), ['claude-code', 'codex']);
    for (const adapter of adapters) {
      const installed = new Map(
        adapter
          .layoutFor(pkg)
          .entries.map((entry) => [entry.path, entry.content ?? files.get(entry.copyFrom)]),
      );
      assertRoutes(installed, name, count);
      for (const path of files.keys()) {
        if (path.endsWith('.md')) assert.ok(installed.has(path), `${adapter.id} omits ${path}`);
      }
      for (const [, old, owner, target] of routes) {
        assert.equal(owner, old === 'skill-engineering' ? old : 'engineering-workflow');
        if (owner !== name) continue;
        assert.ok(
          old === name || pkg.manifest.keywords.includes(old),
          `Missing search keyword ${old}`,
        );
        assertTarget(installed, target, old);
      }
    }
  });
}
