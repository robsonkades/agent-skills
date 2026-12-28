import assert from 'node:assert/strict';
import { posix } from 'node:path';
import { test } from 'node:test';
import { fileURLToPath, URL } from 'node:url';
import { decodeText, validateDirectory } from '@jvm-expert/core';
import { NodeFileSystem, NodeHasher } from '@jvm-expert/node';
import { LocalRegistry } from '@jvm-expert/registry';
import { createValidationContext } from '../packages/cli/dist/container.js';
import { migrationFor } from './migration-map.mjs';

const formerNames = [
  'engineering-workflow',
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

function assertRoutes(files) {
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
  const skillGuides = targets.filter((path) => path.startsWith('references/skill-engineering/'));
  assert.equal(targets.length - skillGuides.length, 10);
  assert.deepEqual(skillGuides.sort(), [
    'references/skill-engineering/evaluation.md',
    'references/skill-engineering/guide.md',
    'references/skill-engineering/review-and-modernization.md',
  ]);
  const [delivery, authoring] = root.split(/^## Skill engineering$/m);
  assert.ok(delivery.includes('](#skill-engineering)'));
  for (const target of targets) {
    const section = skillGuides.includes(target) ? authoring : delivery;
    assert.ok(section.includes(`](${target})`), `Wrong section for ${target}`);
  }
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

test('registry search finds development for both specialties and both former names', async () => {
  const registry = new LocalRegistry({
    name: 'official',
    root: fileURLToPath(new URL('../', import.meta.url)),
    fs: new NodeFileSystem(),
    hasher: new NodeHasher(),
  });
  for (const text of [
    'development',
    'engineering-workflow',
    'skill-engineering',
    'skill authoring',
    'skill review',
    'skill engineering',
    'code review',
    'software delivery',
  ]) {
    const results = await registry.search({ text, limit: 1 });
    assert.equal(results[0]?.name, 'development', text);
  }
});

async function loadDevelopment() {
  const context = createValidationContext();
  const directory = fileURLToPath(new URL('../skills/development/', import.meta.url));
  const { issues, pkg } = await validateDirectory(context, directory, { strict: true });
  assert.deepEqual(issues, []);
  assert.equal(pkg.manifest.name, 'development');
  assert.deepEqual(pkg.manifest.dependencies, []);
  const files = new Map(pkg.files.map(({ path, bytes }) => [path, bytes]));
  const adapters = [...context.agents.all()];
  assert.deepEqual(adapters.map(({ id }) => id).sort(), ['claude-code', 'codex']);
  const layouts = adapters.map((adapter) => {
    const installed = new Map(
      adapter
        .layoutFor(pkg)
        .entries.map((entry) => [entry.path, entry.content ?? files.get(entry.copyFrom)]),
    );
    return { adapter, installed };
  });
  return { pkg, files, layouts };
}

test('development ships a single entrypoint for delivery and skill engineering', async () => {
  const { files, layouts } = await loadDevelopment();
  for (const { adapter, installed } of layouts) {
    assertRoutes(installed);
    for (const path of files.keys()) {
      if (path.endsWith('.md')) assert.ok(installed.has(path), `${adapter.id} omits ${path}`);
      if (path.startsWith('references/')) assert.deepEqual(installed.get(path), files.get(path));
    }
  }
});

test('both adapters preserve unique migration routes for all legacy development names', async () => {
  const { pkg, layouts } = await loadDevelopment();
  const doc = await migrationFor('development');
  const routes = [
    ...doc.matchAll(
      /^\| `([\w-]+)` +\| +\[[^\]]+\]\(\.\.\/skills\/([\w-]+)\/([\w./-]+\.md#[\w-]+)\)/gm,
    ),
  ];
  assert.deepEqual(routes.map(([, old]) => old).sort(), [...formerNames].sort());
  assert.equal(new Set(routes.map(([, , , target]) => target)).size, formerNames.length);
  for (const { installed } of layouts) {
    for (const [, old, owner, target] of routes) {
      assert.equal(owner, 'development');
      assert.ok(pkg.manifest.keywords.includes(old), `Missing search keyword ${old}`);
      assertTarget(installed, target, old);
    }
  }
});
