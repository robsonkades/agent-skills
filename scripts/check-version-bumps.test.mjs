import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, readFileSync, rmSync, symlinkSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, isAbsolute, join, relative, resolve } from 'node:path';
import { test } from 'node:test';
import { fileURLToPath, pathToFileURL } from 'node:url';

import { computePackageIntegrity, stringifyRegistryIndex } from '@jvm-expert/core';
import { buildPackage } from '@jvm-expert/core/testing';
import { NodeHasher } from '@jvm-expert/node';

const repoRoot = resolve(dirname(fileURLToPath(import.meta.url)), '..');
let checker = readFileSync(join(repoRoot, 'scripts/check-version-bumps.mjs'), 'utf8');
// Run the real script in disposable repositories, changing only package import URLs.
for (const name of ['core', 'node']) {
  const specifier = `from '@jvm-expert/${name}'`;
  assert.equal(checker.split(specifier).length, 2);
  checker = checker.replace(
    specifier,
    `from '${pathToFileURL(join(repoRoot, 'packages', name, 'dist/index.js')).href}'`,
  );
}

function fixture(t, { history = true } = {}) {
  const tempRoot = resolve(tmpdir());
  const workspace = mkdtempSync(join(tempRoot, 'agent-skills-version-test-'));
  t.after(() => {
    const withinTemp = relative(tempRoot, resolve(workspace));
    assert.ok(withinTemp && !withinTemp.startsWith('..') && !isAbsolute(withinTemp));
    assert.ok(withinTemp.startsWith('agent-skills-version-test-'));
    rmSync(workspace, { recursive: true, force: true });
  });
  const write = (path, contents) => {
    const target = join(workspace, path);
    mkdirSync(dirname(target), { recursive: true });
    writeFileSync(target, contents);
  };
  write('scripts/check-version-bumps.mjs', checker);
  write('empty.gitconfig', '');
  mkdirSync(join(workspace, 'empty-hooks'));
  // No inherited Git routing, signing, hooks, Actions context or real agent roots.
  const env = Object.fromEntries(
    Object.entries(process.env).filter(([name]) => !/^(GIT_|GITHUB_)/i.test(name)),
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
    GIT_AUTHOR_NAME: 'Version fixture',
    GIT_AUTHOR_EMAIL: 'version-fixture@example.invalid',
    GIT_COMMITTER_NAME: 'Version fixture',
    GIT_COMMITTER_EMAIL: 'version-fixture@example.invalid',
    GIT_CONFIG_COUNT: '3',
    GIT_CONFIG_KEY_0: 'core.hooksPath',
    GIT_CONFIG_VALUE_0: join(workspace, 'empty-hooks'),
    GIT_CONFIG_KEY_1: 'commit.gpgsign',
    GIT_CONFIG_VALUE_1: 'false',
    GIT_CONFIG_KEY_2: 'core.autocrlf',
    GIT_CONFIG_VALUE_2: 'false',
  });
  const git = (...args) => {
    const result = spawnSync('git', args, {
      cwd: workspace,
      env,
      encoding: 'utf8',
      timeout: 15_000,
      windowsHide: true,
    });
    assert.ifError(result.error);
    assert.equal(result.status, 0, result.stdout + result.stderr);
    return result.stdout.trim();
  };
  const packages = new Map();
  const put = (options = {}) => {
    const pkg = buildPackage({ name: 'fixture-skill', version: '1.0.0', ...options });
    packages.set(pkg.manifest.name, pkg);
    for (const file of pkg.files) write(`skills/${pkg.manifest.name}/${file.path}`, file.bytes);
  };
  const index = () => ({
    schemaVersion: 1,
    name: 'fixture',
    skills: [...packages.values()].map((pkg) => ({
      name: pkg.manifest.name,
      description: pkg.manifest.description,
      keywords: [],
      latest: pkg.manifest.version,
      versions: [
        {
          version: pkg.manifest.version,
          path: `skills/${pkg.manifest.name}`,
          integrity: computePackageIntegrity(pkg, new NodeHasher()),
          deprecated: false,
        },
      ],
    })),
  });
  const regenerate = () => write('registry/skills.yaml', stringifyRegistryIndex(index()));
  const commit = () => {
    git('add', '--', 'skills', 'registry', '.gitattributes');
    git('commit', '--quiet', '--allow-empty', '-m', 'fixture snapshot');
    return git('rev-parse', 'HEAD');
  };
  const run = (args = [], overrides = {}, directory = workspace) => {
    const result = spawnSync(
      process.execPath,
      [join(directory, 'scripts/check-version-bumps.mjs'), ...args],
      {
        cwd: directory,
        env: { ...env, ...overrides },
        encoding: 'utf8',
        timeout: 15_000,
        windowsHide: true,
      },
    );
    assert.ifError(result.error);
    assert.equal(result.signal, null, result.stdout + result.stderr);
    return result;
  };
  const github = (eventName, payload, ref = 'refs/heads/main') => {
    write('event.json', JSON.stringify(payload));
    return {
      GITHUB_ACTIONS: 'true',
      GITHUB_EVENT_NAME: eventName,
      GITHUB_EVENT_PATH: join(workspace, 'event.json'),
      GITHUB_REF: ref,
    };
  };
  write('.gitattributes', '* -text\n');
  put();
  regenerate();
  let baseline;
  if (history) {
    git('init', '--quiet');
    baseline = commit();
  }
  return { workspace, write, git, put, index, regenerate, commit, run, github, baseline };
}

function assertRejected(result, pattern) {
  assert.notEqual(result.status, 0, result.stdout + result.stderr);
  assert.match(result.stderr, pattern);
  assert.doesNotMatch(result.stdout, /skipped|version bumps: OK/);
}

test('keeps the local HEAD comparison and reports its resolved baseline', (t) => {
  const f = fixture(t);
  const result = f.run();
  assert.equal(result.status, 0, result.stdout + result.stderr);
  assert.match(result.stdout, /1 skill version\(s\)/);
  assert.ok(result.stdout.includes(f.baseline));
  f.put({ body: 'Changed before committing.' });
  const changed = f.run();
  assert.equal(changed.status, 1);
  assertRejected(changed, /fixture-skill@1\.0\.0/);
});

test('rejects a same-version mutation even after the regenerated index is committed', (t) => {
  const f = fixture(t);
  f.put({ body: 'Changed and committed under the published version.' });
  f.regenerate();
  f.commit();
  assert.equal(f.run().status, 0, 'Local HEAD alone cannot protect committed changes');
  const result = f.run(['--base-ref', f.baseline]);
  assert.equal(result.status, 1);
  assertRejected(result, /fixture-skill@1\.0\.0/);
});

test('accepts a valid version bump and a new package against an independent baseline', (t) => {
  const f = fixture(t);
  f.put({ version: '1.0.1', body: 'A properly versioned correction.' });
  f.put({ name: 'new-skill' });
  f.regenerate();
  f.commit();
  const result = f.run(['--base-ref', f.baseline]);
  assert.equal(result.status, 0, result.stdout + result.stderr);
  assert.match(result.stdout, /0 skill version\(s\).*2 new/);
});

test('accepts an explicit registry file without Git history and still detects mutations', (t) => {
  const f = fixture(t, { history: false });
  f.write('baseline with spaces.yaml', stringifyRegistryIndex(f.index()));
  const args = ['--base-registry', 'baseline with spaces.yaml'];
  assert.equal(f.run(args).status, 0);
  f.put({ body: 'A changed payload.' });
  f.regenerate();
  assertRejected(f.run(args), /fixture-skill@1\.0\.0/);
});

test('fails instead of skipping when the local committed baseline is absent', (t) => {
  const f = fixture(t, { history: false });
  assertRejected(f.run(), /baseline/i);
});

test('does not fall back when an explicit ref or file is unavailable', (t) => {
  const f = fixture(t);
  assertRejected(f.run(['--base-ref', 'missing-base']), /baseline/i);
  assertRejected(f.run(['--base-registry', 'missing.yaml']), /baseline/i);
});

test('rejects malformed, empty, hashless and ambiguous registry baselines', (t) => {
  const f = fixture(t);
  const noIntegrity = f.index();
  delete noIntegrity.skills[0].versions[0].integrity;
  const duplicate = f.index();
  duplicate.skills[0].versions.push({ ...duplicate.skills[0].versions[0] });
  const duplicateSkill = f.index();
  duplicateSkill.skills.push({ ...duplicateSkill.skills[0] });
  for (const contents of [
    'skills: [',
    '{}',
    'schemaVersion: 1\nskills: []\n',
    JSON.stringify(noIntegrity),
    JSON.stringify(duplicate),
    JSON.stringify(duplicateSkill),
  ]) {
    f.write('bad.yaml', contents);
    assertRejected(f.run(['--base-registry', 'bad.yaml']), /baseline/i);
  }
});

test('rejects invalid and conflicting command options as usage errors', (t) => {
  const f = fixture(t);
  for (const args of [
    ['--unknown'],
    ['--base-ref'],
    ['--base-ref', ''],
    ['--base-ref', '--help'],
    ['--base-ref', 'HEAD', '--base-registry', 'baseline.yaml'],
    ['--base-ref', 'HEAD', '--base-ref', 'HEAD'],
  ]) {
    assert.equal(f.run(args).status, 2, JSON.stringify(args));
  }
});

test('uses the PR base SHA instead of the committed head index in GitHub Actions', (t) => {
  const f = fixture(t);
  f.put({ body: 'PR mutation without a version bump.' });
  f.regenerate();
  f.commit();
  const env = f.github('pull_request', { pull_request: { base: { sha: f.baseline } } });
  assertRejected(f.run([], env), /fixture-skill@1\.0\.0/);
});

test('uses the pre-push SHA across a multi-commit push instead of HEAD parent', (t) => {
  const f = fixture(t);
  f.put({ body: 'Mutation in the first pushed commit.' });
  f.regenerate();
  f.commit();
  f.commit();
  const env = f.github('push', { before: f.baseline });
  assertRejected(f.run([], env), /fixture-skill@1\.0\.0/);
});

test('tag releases compare with the preceding release, excluding all tags on HEAD', (t) => {
  const f = fixture(t);
  f.git('tag', '-a', 'v1.0.0', '-m', 'baseline release');
  f.put({ body: 'Mutation committed before creating release tags.' });
  f.regenerate();
  f.commit();
  f.git('tag', 'v1.1.0');
  f.git('tag', 'v1.1.1');
  const env = f.github('push', { before: '0'.repeat(40) }, 'refs/tags/v1.1.1');
  const result = f.run([], env);
  assertRejected(result, /fixture-skill@1\.0\.0/);
  assert.match(result.stdout, /v1\.0\.0/);
  assert.ok(result.stdout.includes(f.baseline));
});

test('manual workflows use an ancestor release for both tagged and untagged heads', (t) => {
  const f = fixture(t);
  f.git('tag', 'v1.0.0');
  f.put({ body: 'Mutation before a manually triggered workflow.' });
  f.regenerate();
  f.commit();
  const env = f.github('workflow_dispatch', {});
  assertRejected(f.run([], env), /fixture-skill@1\.0\.0/);
  f.git('tag', 'v1.1.0');
  assertRejected(f.run([], env), /fixture-skill@1\.0\.0/);
});

test('GitHub Actions accepts properly bumped releases and PRs', (t) => {
  const f = fixture(t);
  f.git('tag', 'v1.0.0');
  f.put({ version: '1.0.1' });
  f.regenerate();
  f.commit();
  f.git('tag', 'v1.1.0');
  for (const args of [
    ['push', {}, 'refs/tags/v1.1.0'],
    ['pull_request', { pull_request: { base: { sha: f.baseline } } }],
  ]) {
    const result = f.run([], f.github(...args));
    assert.equal(result.status, 0, result.stdout + result.stderr);
  }
});

test('rejects absent, zero, unavailable and self-referential CI baselines', (t) => {
  const f = fixture(t);
  for (const before of [undefined, '0'.repeat(40), 'f'.repeat(40), f.baseline, '--help', 'HEAD']) {
    assertRejected(f.run([], f.github('push', { before })), /baseline/i);
  }
  assertRejected(f.run(['--base-ref', 'HEAD'], f.github('push', {})), /resolves to HEAD/);
  assertRejected(
    f.run([], { GITHUB_ACTIONS: 'true', GITHUB_EVENT_NAME: 'pull_request' }),
    /GITHUB_EVENT_PATH/,
  );
  assertRejected(f.run([], f.github('pull_request', {})), /baseline/i);
  assertRejected(f.run([], f.github('schedule', {})), /baseline/i);
  f.write('event.json', '{');
  assertRejected(
    f.run([], {
      GITHUB_ACTIONS: 'true',
      GITHUB_EVENT_NAME: 'pull_request',
      GITHUB_EVENT_PATH: join(f.workspace, 'event.json'),
    }),
    /baseline/i,
  );
});

test('fails when no prior release exists instead of using the current release', (t) => {
  const f = fixture(t);
  f.commit();
  f.git('tag', 'v1.0.0');
  assertRejected(f.run([], f.github('push', {}, 'refs/tags/v1.0.0')), /baseline/i);
});

test('rejects automatic CI selection in a shallow clone and supports a supplied registry', (t) => {
  const f = fixture(t);
  f.git('tag', 'v1.0.0');
  f.put({ body: 'Mutation whose baseline will be absent in a shallow clone.' });
  f.regenerate();
  f.commit();
  f.git('tag', 'v1.1.0');
  const clone = join(f.workspace, 'shallow');
  f.git('clone', '--quiet', '--depth', '1', pathToFileURL(f.workspace).href, clone);
  f.write('shallow/scripts/check-version-bumps.mjs', checker);
  const env = f.github('push', {}, 'refs/tags/v1.1.0');
  assertRejected(f.run([], env, clone), /shallow/i);
  f.write('shallow/baseline.yaml', f.git('show', `${f.baseline}:registry/skills.yaml`));
  assertRejected(f.run(['--base-registry', 'baseline.yaml'], env, clone), /fixture-skill@1\.0\.0/);
});

test('does not select a release tag from a merged side branch', (t) => {
  const f = fixture(t);
  f.git('tag', 'v1.0.0');
  const main = f.git('symbolic-ref', '--short', 'HEAD');
  f.git('checkout', '--quiet', '-b', 'side');
  f.put({ body: 'Same-version mutation on a tagged side branch.' });
  f.regenerate();
  f.commit();
  f.git('tag', 'v9.0.0');
  f.git('checkout', '--quiet', main);
  f.git('merge', '--quiet', '--no-ff', '-m', 'merge fixture side branch', 'side');
  f.commit();
  f.git('tag', 'v1.1.0');
  const result = f.run([], f.github('push', {}, 'refs/tags/v1.1.0'));
  assertRejected(result, /fixture-skill@1\.0\.0/);
  assert.match(result.stdout, /refs\/tags\/v1\.0\.0/);
});

test('a baseline ref must contain the registry and malformed committed data cannot be skipped', (t) => {
  const f = fixture(t);
  f.git('rm', '--', 'registry/skills.yaml');
  f.git('commit', '--quiet', '-m', 'fixture missing index');
  assertRejected(f.run(), /baseline/i);
  f.write('registry/skills.yaml', 'skills: [');
  f.commit();
  assertRejected(f.run(), /baseline/i);
  assert.equal(f.run(['--base-ref', f.baseline]).status, 0);
});

test('rejects linked package roots with the security exit code', (t) => {
  const f = fixture(t);
  symlinkSync(
    join(f.workspace, 'skills/fixture-skill'),
    join(f.workspace, 'skills/linked-package'),
    process.platform === 'win32' ? 'junction' : 'dir',
  );
  const result = f.run();
  assert.equal(result.status, 5, result.stdout + result.stderr);
  assertRejected(result, /Symbolic links/);
});

test('does not treat invalid package loader results as new unpublished versions', (t) => {
  const f = fixture(t);
  f.put({ version: '1.0.1', manifestExtras: 'unknown-field: true' });
  const result = f.run();
  assert.equal(result.status, 3, result.stdout + result.stderr);
  assertRejected(result, /unknown-field/);
});
