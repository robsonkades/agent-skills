import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, isAbsolute, join, relative, resolve } from 'node:path';
import { test } from 'node:test';
import { fileURLToPath, pathToFileURL } from 'node:url';

import { buildPackage } from '@jvm-expert/core/testing';

const repoRoot = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const builder = readFileSync(join(repoRoot, 'scripts', 'build-registry-index.mjs'), 'utf8');
const table = (owner) => `| Question | Owner |\n| --- | --- |\n| Example | \`${owner}\` |`;

// Execute the real builder against small catalogs. Only package import locations change;
// the copied script still discovers its catalog relative to its own file.
let isolatedBuilder = builder;
for (const name of ['core', 'node']) {
  const specifier = `from '@jvm-expert/${name}'`;
  assert.equal(isolatedBuilder.split(specifier).length, 2, `Expected one ${name} import`);
  isolatedBuilder = isolatedBuilder.replace(
    specifier,
    `from '${pathToFileURL(join(repoRoot, 'packages', name, 'dist', 'index.js')).href}'`,
  );
}
const validationSpecifier = "from './catalog-validation.mjs'";
assert.equal(isolatedBuilder.split(validationSpecifier).length, 2);
isolatedBuilder = isolatedBuilder.replace(
  validationSpecifier,
  `from '${pathToFileURL(join(repoRoot, 'scripts', 'catalog-validation.mjs')).href}'`,
);

const cases = [
  {
    name: 'rejects undeclared single-word routing targets',
    target: 'debugging',
    body: table('debugging'),
    error: 'points at "debugging" without declaring or suggesting it',
  },
  {
    name: 'accepts a single-word routing dependency',
    target: 'debugging',
    body: table('debugging'),
    dependencies: { debugging: '^1.0.0' },
  },
  {
    name: 'rejects an undeclared single-word prose handoff',
    target: 'idempotency',
    body: 'Use `idempotency` for safe replay.',
    error: 'points at "idempotency" without declaring or suggesting it',
  },
  {
    name: 'accepts a suggested single-word prose handoff',
    target: 'idempotency',
    body: 'Use `idempotency` for safe replay.',
    suggests: 'idempotency',
  },
  {
    name: 'accepts a conditional routing suggestion without a reverse dependency path',
    target: 'safepoints',
    body: table('safepoints'),
    suggests: 'safepoints',
  },
  {
    name: 'accepts a routing suggestion whose target depends on its origin',
    target: 'safepoints',
    body: table('safepoints'),
    suggests: 'safepoints',
    reverseDependency: true,
  },
  {
    name: 'still requires a suggestion when the reverse dependency exists',
    target: 'safepoints',
    body: table('safepoints'),
    reverseDependency: true,
    error: 'points at "safepoints" without declaring or suggesting it',
  },
  {
    name: 'accepts a depth-ladder suggestion without forcing a dependency',
    target: 'tdd',
    body: 'See [the depth ladder](references/depth-ladder.md).',
    suggests: 'tdd',
    extraFiles: { 'references/depth-ladder.md': table('tdd') },
  },
  {
    name: 'continues rejecting undeclared hyphenated routing targets',
    target: 'test-design',
    body: table('test-design'),
    error: 'points at "test-design" without declaring or suggesting it',
  },
  {
    name: 'ignores self references and names outside the catalog',
    target: 'debugging',
    body: 'The `fixture-owner` example uses `imaginary` and `not-a-published-skill` labels.',
  },
  {
    name: 'accepts an optional dependency as a declared routing target',
    target: 'debugging',
    body: table('debugging'),
    optionalDependencies: { debugging: '^1.0.0' },
  },
  {
    name: 'accepts a required dependency as a declared prose handoff',
    target: 'debugging',
    body: 'Use `debugging` when the investigation needs it.',
    dependencies: { debugging: '^1.0.0' },
  },
  {
    name: 'rejects an undeclared reference inside a depth ladder',
    target: 'tdd',
    body: 'See [the depth ladder](references/depth-ladder.md).',
    extraFiles: { 'references/depth-ladder.md': table('tdd') },
    error: 'points at "tdd" without declaring or suggesting it',
  },
  {
    name: 'rejects suggestions without a published target',
    target: 'missing-skill',
    body: 'Use `missing-skill` for a separate specialist investigation.',
    suggests: 'missing-skill',
    omitTarget: true,
    error: 'suggests "missing-skill", which is not published',
  },
  {
    name: 'rejects required dependencies without a published target',
    target: 'missing-skill',
    body: 'This workflow requires a specialist package before it can execute.',
    dependencies: { 'missing-skill': '^1.0.0' },
    omitTarget: true,
    error: 'depends on "missing-skill", which is not published',
  },
  {
    name: 'permits an unavailable optional dependency',
    target: 'missing-skill',
    body: 'This workflow can continue when an optional specialist is unavailable.',
    optionalDependencies: { 'missing-skill': '^1.0.0' },
    omitTarget: true,
  },
  {
    name: 'rejects an incompatible required dependency range',
    target: 'debugging',
    targetVersion: '2.0.0',
    body: table('debugging'),
    dependencies: { debugging: '^1.0.0' },
    error: 'requires debugging@^1.0.0, but the only published version is 2.0.0',
  },
  {
    name: 'rejects an incompatible range for a published optional dependency',
    target: 'debugging',
    targetVersion: '2.0.0',
    body: table('debugging'),
    optionalDependencies: { debugging: '^1.0.0' },
    error: 'requires debugging@^1.0.0, but the only published version is 2.0.0',
  },
  {
    name: 'rejects a real required dependency cycle',
    target: 'debugging',
    body: table('debugging'),
    dependencies: { debugging: '^1.0.0' },
    reverseDependency: true,
    error: 'dependency cycle',
  },
  {
    name: 'rejects a real cycle through an available optional dependency',
    target: 'debugging',
    body: table('debugging'),
    optionalDependencies: { debugging: '^1.0.0' },
    reverseDependency: true,
    error: 'dependency cycle',
  },
  {
    name: 'rejects a transitive dependency cycle',
    target: 'debugging',
    body: table('debugging'),
    dependencies: { debugging: '^1.0.0' },
    targetDependencies: { 'middle-step': '^1.0.0' },
    extraPackages: [
      { name: 'middle-step', version: '1.0.0', dependencies: { 'fixture-owner': '^1.0.0' } },
    ],
    error: 'dependency cycle',
  },
  {
    name: 'accepts reciprocal suggestions without treating them as dependency cycles',
    target: 'debugging',
    body: table('debugging'),
    suggests: 'debugging',
    reverseSuggestion: true,
  },
];

for (const scenario of cases) {
  test(scenario.name, (t) => {
    const tempRoot = resolve(tmpdir());
    const workspace = mkdtempSync(join(tempRoot, 'agent-skills-index-test-'));
    t.after(() => {
      const withinTemp = relative(tempRoot, resolve(workspace));
      assert.ok(withinTemp && !withinTemp.startsWith('..') && !isAbsolute(withinTemp));
      assert.ok(withinTemp.startsWith('agent-skills-index-test-'));
      rmSync(workspace, { recursive: true, force: true });
    });
    mkdirSync(join(workspace, 'scripts'));
    mkdirSync(join(workspace, 'registry'));
    const indexPath = join(workspace, 'registry', 'skills.yaml');
    const priorIndex = '# Existing fixture index must survive a rejected catalog.\n';
    writeFileSync(indexPath, priorIndex);
    const script = join(workspace, 'scripts', 'build-registry-index.mjs');
    writeFileSync(script, isolatedBuilder);
    const specs = [
      {
        name: 'fixture-owner',
        version: '1.0.0',
        body: scenario.body,
        dependencies: scenario.dependencies,
        optionalDependencies: scenario.optionalDependencies,
        manifestExtras: scenario.suggests ? `suggests:\n  - ${scenario.suggests}` : undefined,
        extraFiles: scenario.extraFiles,
      },
      ...(scenario.omitTarget
        ? []
        : [
            {
              name: scenario.target,
              version: scenario.targetVersion ?? '1.0.0',
              dependencies:
                scenario.targetDependencies ??
                (scenario.reverseDependency ? { 'fixture-owner': '^1.0.0' } : undefined),
              manifestExtras: scenario.reverseSuggestion
                ? 'suggests:\n  - fixture-owner'
                : undefined,
            },
          ]),
      ...(scenario.extraPackages ?? []),
    ];
    for (const spec of specs) {
      for (const file of buildPackage(spec).files) {
        const target = join(workspace, 'skills', spec.name, file.path);
        mkdirSync(dirname(target), { recursive: true });
        writeFileSync(target, file.bytes);
      }
    }
    const result = spawnSync(process.execPath, [script], {
      cwd: workspace,
      encoding: 'utf8',
      timeout: 15_000,
      windowsHide: true,
    });
    assert.ifError(result.error);
    assert.equal(result.signal, null);
    assert.equal(result.status, scenario.error ? 1 : 0, result.stdout + result.stderr);
    if (scenario.error) {
      assert.ok(result.stderr.includes(scenario.error), result.stderr);
      assert.equal(readFileSync(indexPath, 'utf8'), priorIndex);
    } else {
      assert.ok(result.stdout.includes(`Wrote registry/skills.yaml with ${specs.length} skills`));
      assert.match(
        readFileSync(join(workspace, 'registry', 'skills.yaml'), 'utf8'),
        /fixture-owner/,
      );
    }
  });
}

test('test scripts discover repository and skill suites and propagate a skill failure', (t) => {
  const scripts = JSON.parse(readFileSync(join(repoRoot, 'package.json'), 'utf8')).scripts;
  const testOnly = scripts['test:only'];
  assert.match(testOnly, /^node --test(?: "[^"]+")+$/);
  assert.ok(scripts.test.endsWith(`&& ${testOnly}`), 'npm test must run the same test selection');
  const patterns = [...testOnly.matchAll(/"([^"]+)"/g)].map((match) => match[1]);
  const tempRoot = resolve(tmpdir());
  const workspace = mkdtempSync(join(tempRoot, 'agent-skills-test-discovery-'));
  t.after(() => {
    const withinTemp = relative(tempRoot, resolve(workspace));
    assert.ok(withinTemp && !withinTemp.startsWith('..') && !isAbsolute(withinTemp));
    assert.ok(withinTemp.startsWith('agent-skills-test-discovery-'));
    rmSync(workspace, { recursive: true, force: true });
  });
  writeFileSync(join(workspace, 'package.json'), '{"type":"module"}\n');
  const fixtures = [
    ['packages/core/test/nested/discovery.test.ts', 'package fixture discovered'],
    ['scripts/discovery.test.mjs', 'repository fixture discovered'],
    ['skills/first-skill/scripts/discovery.test.mjs', 'first skill fixture discovered'],
    ['skills/second-skill/scripts/discovery.test.mjs', 'second skill fixture discovered'],
  ];
  for (const [path, label] of fixtures) {
    const target = join(workspace, path);
    mkdirSync(dirname(target), { recursive: true });
    writeFileSync(target, `import test from 'node:test';\ntest('${label}', () => {});\n`);
  }
  const env = { ...process.env };
  delete env.NODE_TEST_CONTEXT;
  const run = () =>
    spawnSync(process.execPath, ['--test', '--test-reporter=tap', ...patterns], {
      cwd: workspace,
      encoding: 'utf8',
      timeout: 15_000,
      windowsHide: true,
      env,
    });
  const passing = run();
  assert.ifError(passing.error);
  assert.equal(passing.signal, null);
  assert.equal(passing.status, 0, passing.stdout + passing.stderr);
  for (const [, label] of fixtures) assert.ok(passing.stdout.includes(label), passing.stdout);
  assert.match(passing.stdout, /# tests 4\b/);
  assert.match(passing.stdout, /# fail 0\b/);

  writeFileSync(
    join(workspace, fixtures[3][0]),
    "import test from 'node:test';\ntest('second skill fixture discovered', () => { throw new Error('skill sentinel failed'); });\n",
  );
  const failing = run();
  assert.ifError(failing.error);
  assert.equal(failing.signal, null);
  assert.equal(failing.status, 1, failing.stdout + failing.stderr);
  assert.match(failing.stdout, /skill sentinel failed/);
  assert.match(failing.stdout, /# tests 4\b/);
  assert.match(failing.stdout, /# fail 1\b/);
});
