import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, isAbsolute, join, relative, resolve } from 'node:path';
import { test } from 'node:test';
import { fileURLToPath, URL } from 'node:url';

const builder = fileURLToPath(new URL('./build-audit-reports.mjs', import.meta.url));
const syncVersions = fileURLToPath(
  new URL('./sync-skills-dictionary-versions.mjs', import.meta.url),
);
const entrypoint = 'skills/fixture-skill/SKILL.md';
const original = '---\nname: fixture-skill\ndescription: A fixture skill.\n---\n\n# Fixture\n';

function fixture(t, extraFiles = {}) {
  const tempRoot = resolve(tmpdir());
  const workspace = mkdtempSync(join(tempRoot, 'agent-skills-audit-test-'));
  t.after(() => {
    const withinTemp = relative(tempRoot, resolve(workspace));
    assert.ok(withinTemp && !withinTemp.startsWith('..') && !isAbsolute(withinTemp));
    assert.ok(withinTemp.startsWith('agent-skills-audit-test-'));
    rmSync(workspace, { recursive: true, force: true });
  });
  const write = (path, contents) => {
    const target = join(workspace, path);
    mkdirSync(dirname(target), { recursive: true });
    writeFileSync(target, contents);
  };
  write('empty.gitconfig', '');
  mkdirSync(join(workspace, 'empty-hooks'));
  // Neither inherited Git routing/configuration nor signing/hooks may reach the real repo.
  const env = Object.fromEntries(
    Object.entries(process.env).filter(([name]) => !/^GIT_/i.test(name)),
  );
  Object.assign(env, {
    HOME: workspace,
    USERPROFILE: workspace,
    AGENT_SKILLS_HOME: join(workspace, '.agent-skills'),
    CLAUDE_CONFIG_DIR: join(workspace, '.claude'),
    CODEX_HOME: join(workspace, '.codex'),
    GIT_CONFIG_NOSYSTEM: '1',
    GIT_CONFIG_GLOBAL: join(workspace, 'empty.gitconfig'),
    GIT_TERMINAL_PROMPT: '0',
    GIT_AUTHOR_NAME: 'Audit fixture',
    GIT_AUTHOR_EMAIL: 'audit-fixture@example.invalid',
    GIT_COMMITTER_NAME: 'Audit fixture',
    GIT_COMMITTER_EMAIL: 'audit-fixture@example.invalid',
    GIT_CONFIG_COUNT: '3',
    GIT_CONFIG_KEY_0: 'core.hooksPath',
    GIT_CONFIG_VALUE_0: join(workspace, 'empty-hooks'),
    GIT_CONFIG_KEY_1: 'commit.gpgsign',
    GIT_CONFIG_VALUE_1: 'false',
    GIT_CONFIG_KEY_2: 'core.autocrlf',
    GIT_CONFIG_VALUE_2: 'false',
  });
  const execute = (command, args) => {
    const result = spawnSync(command, args, {
      cwd: workspace,
      env,
      encoding: 'utf8',
      timeout: 15_000,
      windowsHide: true,
    });
    assert.ifError(result.error);
    assert.equal(result.signal, null);
    assert.equal(result.status, 0, result.stdout + result.stderr);
    return result.stdout;
  };
  const git = (...args) => execute('git', args);
  write('.gitignore', '**/.tmp/\n**/target/\nreports/audit/\n');
  write('.gitattributes', '*.bin binary\n');
  write('SKILLS.md', '# Skills\n\n### A. JVM Memory\n\n#### `fixture-skill`\n');
  write(entrypoint, original);
  write('skills/fixture-skill/skill.yaml', 'name: fixture-skill\nversion: 1.0.0\n');
  for (const [path, contents] of Object.entries(extraFiles)) write(path, contents);
  git('init', '--quiet');
  git('add', '--', '.');
  // This commit exists only in the disposable fixture and supplies the audited baseline.
  git('commit', '--quiet', '-m', 'fixture baseline');
  const baseline = git('rev-parse', 'HEAD').trim();
  const run = () => {
    const summary = JSON.parse(execute(process.execPath, [builder]));
    return {
      summary,
      inventory: readFileSync(join(workspace, 'reports/audit/INVENTORY.md'), 'utf8'),
      observations: readFileSync(join(workspace, 'reports/audit/SKILL-SCORES.md'), 'utf8'),
    };
  };
  const syncCatalog = () => {
    execute(process.execPath, [syncVersions]);
    return readFileSync(join(workspace, 'SKILLS.md'), 'utf8');
  };
  return { write, git, baseline, run, syncCatalog };
}

function assertUnmeasured({ summary, observations }) {
  assert.ok(summary.evaluation, 'Behavioral evaluation status must be explicit');
  assert.equal(summary.evaluation.status, 'not-measured');
  for (const field of ['overallBefore', 'overallAfter', 'dimensions']) {
    assert.equal(
      Object.hasOwn(summary, field),
      false,
      `${field} must not contain fabricated scores`,
    );
  }
  for (const category of Object.values(summary.categories)) {
    assert.equal(Object.hasOwn(category, 'before'), false);
    assert.equal(Object.hasOwn(category, 'after'), false);
  }
  assert.match(observations, /Technical assessment:\*\* not performed by this command/);
  assert.match(observations, /Behavioral evaluation:\*\* not measured by this command/);
  assert.match(observations, /Effect of changes:\*\* unknown/);
  assert.doesNotMatch(
    observations,
    /\bExpert\b|evidence-calibrated review judgments|No material technical weakness|Reviewed without content changes|Major weaknesses before/,
  );
}

function observation(report, label) {
  const row = report.split('\n').find((line) => line.split('|')[1]?.trim() === label);
  assert.ok(row, `Missing observation: ${label}`);
  return row.split('|')[2].trim();
}

test('unchanged sources stay unassessed and replace stale scorecards', (t) => {
  const f = fixture(t);
  f.write('reports/audit/SKILL-SCORES.md', '# Expert\n\nOverall: 9.9; no weaknesses remain.\n');
  const started = Date.now();
  const result = f.run();
  assertUnmeasured(result);
  assert.equal(result.summary.baselineCommit, f.baseline);
  const generated = Date.parse(result.summary.generatedAt);
  assert.ok(generated >= started && generated <= Date.now());
  assert.equal(result.summary.skills, 1);
  assert.equal(result.summary.files, 2);
  assert.equal(result.summary.changed, 0);
  assert.equal(result.summary.inventoryScope, 'git-visible-regular-source-files');
  assert.match(result.inventory, /not a validated shipped or installed file set/);
  assert.equal(observation(result.observations, 'Version at baseline'), '1.0.0');
  assert.equal(observation(result.observations, 'Current version'), '1.0.0');
  assert.doesNotMatch(result.observations, /Overall: 9\.9|no weaknesses remain/);
});

test('formatting-only staged and unstaged edits are counted against HEAD without inferring a gain', (t) => {
  const f = fixture(t);
  const before = f.run();
  f.write(entrypoint, `${original}\n`);
  f.git('add', '--', entrypoint);
  f.write(entrypoint, `${original}\n\n`);
  assert.match(f.git('diff', '--cached', '--numstat'), /^1\t0\t/);
  assert.match(f.git('diff', '--numstat'), /^1\t0\t/);
  const after = f.run();
  assert.equal(after.summary.changed, 1);
  assert.equal(observation(after.observations, 'Tracked text lines added'), '2');
  assert.equal(observation(after.observations, 'Tracked text lines removed'), '0');
  assert.equal(observation(after.observations, 'Current version'), '1.0.0');
  assert.match(after.observations, /skills\/fixture-skill\/SKILL\.md/);
  assertUnmeasured(before);
  assertUnmeasured(after);
  assert.deepEqual(after.summary.evaluation, before.summary.evaluation);
  assert.equal(after.summary.baselineCommit, f.baseline);
});

test('keyword and reference growth stays unmeasured while binary and ignored artifacts are counted honestly', (t) => {
  const f = fixture(t, { 'skills/fixture-skill/assets/data.bin': new Uint8Array([0, 1, 2]) });
  const before = f.run();
  f.write(
    entrypoint,
    `${original}decision prefer avoid trade-off production latency failure troubleshooting test verify validation\n`,
  );
  f.write(
    'skills/fixture-skill/references/more.md',
    '# Additional words\n\nTest verify performance.\n',
  );
  f.write('skills/fixture-skill/assets/data.bin', new Uint8Array([0, 3, 4, 5]));
  f.write('skills/fixture-skill/.tmp/private.bin', new Uint8Array([0, 99]));
  f.write('skills/fixture-skill/target/generated.bin', new Uint8Array([0, 98]));
  const after = f.run();
  assert.equal(before.summary.files, 3);
  assert.equal(after.summary.files, 4);
  assert.equal(observation(after.observations, 'Reference files'), '1');
  assert.equal(observation(after.observations, 'Tracked binary files changed'), '1');
  assert.equal(observation(after.observations, 'Tracked text lines added'), '1');
  assert.equal(observation(after.observations, 'Tracked text lines removed'), '0');
  assert.equal(observation(after.observations, 'Untracked files'), '1');
  assert.match(after.inventory, /assets\/data\.bin/);
  assert.match(after.inventory, /references\/more\.md/);
  assert.doesNotMatch(after.inventory + after.observations, /private\.bin|generated\.bin/);
  assert.match(after.observations, /Binary changes have no line counts/);
  assertUnmeasured(after);
  assert.deepEqual(after.summary.evaluation, before.summary.evaluation);
});

test('version sync preserves catalog formatting and report categories', (t) => {
  const catalog = '### A. JVM Memory\n\n#### `fixture-skill` — v0.1.0\n\nCheck allocations.\n';
  const f = fixture(t, { 'SKILLS.md': catalog });
  const expected = catalog.replace('v0.1.0', 'v1.0.0');
  assert.equal(f.syncCatalog(), expected);
  assert.equal(f.syncCatalog(), expected);
  assert.equal(f.run().summary.categories.A.count, 1);
});

test('report headings and category boundaries follow the skill catalog', (t) => {
  const f = fixture(t, {
    'SKILLS.md': [
      '### M. Databases and Performance',
      '#### `fixture-skill` — v1.0.0',
      '### N. Spring Boot',
      '#### `spring-boot` — v1.0.0',
      '### O. Domain-driven design',
      '#### `java-ddd` — v1.0.0',
      '## Other topics',
      '#### `unlisted-skill`',
    ].join('\n'),
    'skills/spring-boot/skill.yaml': 'name: spring-boot\nversion: 1.0.0\n',
    'skills/java-ddd/skill.yaml': 'name: java-ddd\nversion: 1.0.0\n',
    'skills/unlisted-skill/skill.yaml': 'name: unlisted-skill\nversion: 1.0.0\n',
  });
  const { summary, inventory, observations } = f.run();
  assert.equal(summary.categories.M.count, 1);
  assert.equal(summary.categories.N.count, 1);
  assert.equal(summary.categories.O.count, 1);
  assert.equal(summary.uncategorized, 1);
  assert.match(inventory, /\|\s*N\s*\|\s*`spring-boot`\s*\|/);
  assert.match(inventory, /\|\s*O\s*\|\s*`java-ddd`\s*\|/);
  assert.match(observations, /## M — Databases and Performance/);
  assert.match(observations, /## N — Spring Boot/);
  assert.match(observations, /## O — Domain-driven design/);
});

test('skills missing from the taxonomy remain visible without inferred categories', (t) => {
  const f = fixture(t, {
    'skills/another-skill/SKILL.md': '# Another skill\n\nGarbage collection and JVM memory.\n',
    'skills/another-skill/skill.yaml': 'name: another-skill\nversion: 2.0.0\n',
  });
  const result = f.run();
  assertUnmeasured(result);
  assert.equal(result.summary.skills, 2);
  assert.equal(result.summary.files, 4);
  assert.equal(result.summary.uncategorized, 1);
  assert.equal(result.summary.categories.A.count, 1);
  assert.equal(result.summary.categories.uncategorized.count, 1);
  assert.match(result.inventory, /\|\s*uncategorized\s*\|\s*`another-skill`\s*\|/);
  assert.match(result.observations, /## uncategorized — Uncategorized in SKILLS\.md/);
  assert.match(result.observations, /### `another-skill`/);
});
