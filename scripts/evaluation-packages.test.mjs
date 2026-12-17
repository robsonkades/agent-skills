import assert from 'node:assert/strict';
import { Buffer } from 'node:buffer';
import { spawnSync } from 'node:child_process';
import { link, mkdir, mkdtemp, readFile, rm, symlink, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { basename, dirname, join, resolve } from 'node:path';
import { fileURLToPath, URL } from 'node:url';
import { test } from 'node:test';
import { buildPackage } from '@jvm-expert/core/testing';
import { validateContract } from './evaluation/contracts.mjs';
import { execute } from './evaluation/executor.mjs';
import { readTree, records, snapshot } from './evaluation/files.mjs';
import { assess, defaultRoot, prepare, readPrepared } from './evaluation/runner.mjs';

const json = (value) => Buffer.from(`${JSON.stringify(value, null, 2)}\n`);
const casePath = 'cases/capacity-planning/resource-cpu.json';
const cli = fileURLToPath(new URL('./evaluate-skills.mjs', import.meta.url));
const clone = (value) => JSON.parse(JSON.stringify(value));

async function temporary(t) {
  const root = await mkdtemp(join(tmpdir(), 'agent-skills-closure-test-'));
  t.after(() => rm(root, { recursive: true, force: true }));
  return root;
}

function own(t, root) {
  assert.equal(resolve(root, '..'), resolve(tmpdir()));
  assert.match(basename(root), /^agent-skills-(eval|assessment|execution)-/);
  t.after(() => rm(root, { recursive: true, force: true }));
}

async function writePackage(root, name, options = {}) {
  const pkg = buildPackage({ name, version: '1.0.0', ...options });
  const directory = join(root, name);
  for (const file of pkg.files) {
    const target = join(directory, file.path);
    await mkdir(dirname(target), { recursive: true });
    await writeFile(target, file.bytes);
  }
  return directory;
}

async function graph(t) {
  const root = await temporary(t);
  const catalog = join(root, 'catalog');
  const target = await writePackage(catalog, 'java-performance', {
    dependencies: { 'dep-left': '^1', 'dep-right': '^1' },
  });
  await writePackage(catalog, 'dep-left', { dependencies: { 'dep-shared': '^1' } });
  await writePackage(catalog, 'dep-right', { dependencies: { 'dep-shared': '~1.0' } });
  await writePackage(catalog, 'dep-shared', { extraFiles: { 'data.txt': 'frozen shared bytes' } });
  const options = { condition: 'revised', skillDirectory: target, dependencyDirectory: catalog };
  return { root, catalog, target, options };
}

async function freeze(t, state) {
  const output = await prepare(defaultRoot, casePath, state.options);
  own(t, output.directory);
  return output;
}

async function rewriteRun(output, change) {
  const run = JSON.parse(await readFile(join(output.directory, 'run.json'), 'utf8'));
  change(run);
  await writeFile(join(output.directory, 'run.json'), json(run));
}

/** Simulate self-consistent hashes from an untrusted import; the graph must still be checked. */
async function resign(output, change = () => {}) {
  const actor = await readTree(join(output.directory, 'actor'));
  await rewriteRun(output, (run) => {
    change(run);
    run.actorFiles = records(actor);
    run.inputSnapshot = snapshot(actor);
    const packageFiles = new Map(
      [...actor].filter(([path]) => path.startsWith('skill/') || path.startsWith('dependencies/')),
    );
    run.packageClosure.sourceSnapshot = snapshot(packageFiles);
    for (const item of run.packageClosure.packages) {
      const prefix = item.name === run.skill?.name ? 'skill/' : `dependencies/${item.name}/`;
      item.sourceSnapshot = snapshot(
        new Map(
          [...packageFiles]
            .filter(([path]) => path.startsWith(prefix))
            .map(([path, bytes]) => [path.slice(prefix.length), bytes]),
        ),
      );
    }
    if (run.skill !== null)
      run.skill = clone(run.packageClosure.packages.find((item) => item.name === run.skill.name));
  });
}

test('freezes a deduplicated transitive closure in dependency order and excludes undeclared answers', async (t) => {
  const state = await graph(t);
  await writeFile(join(state.catalog, 'dep-shared', 'old-answer.md'), 'must not be copied');
  const output = await freeze(t, state);
  assert.equal(output.run.packageClosure.policy, 'required-only');
  assert.deepEqual(
    output.run.packageClosure.packages.map((item) => item.name),
    ['dep-shared', 'dep-left', 'dep-right', 'java-performance'],
  );
  assert.equal(
    output.run.packageClosure.packages.filter((item) => item.name === 'dep-shared').length,
    1,
  );
  const actor = await readTree(join(output.directory, 'actor'));
  assert.ok(actor.has('dependencies/dep-shared/data.txt'));
  assert.ok(![...actor.keys()].some((path) => path.endsWith('old-answer.md')));
  const loaded = await readPrepared(output.directory);
  assert.deepEqual([...loaded.packages[0].requiredBy].sort(), [
    'dep-left@1.0.0',
    'dep-right@1.0.0',
  ]);
});

test('validation and installation use only frozen bytes after the live catalog is removed', async (t) => {
  const state = await graph(t);
  const output = await freeze(t, state);
  await rm(state.catalog, { recursive: true });
  const loaded = await readPrepared(output.directory);
  assert.equal(loaded.packages[0].files.get('data.txt').toString(), 'frozen shared bytes');
  assert.equal(loaded.packages.length, 4);
  const runtimeFile = join(state.root, 'runtime.json');
  await writeFile(
    runtimeFile,
    json({
      schemaVersion: 1,
      image: `sha256:${'a'.repeat(64)}`,
      agent: 'codex',
      purpose: 'offline-client',
      model: 'synthetic-not-a-model',
      client: { name: 'fixture-client', version: '1', versionCommand: ['/fixture', '--version'] },
      command: ['/fixture'],
    }),
  );
  const outputRun = await execute(output.directory, runtimeFile, {
    transport: async (command, args) => {
      assert.equal(command, 'docker');
      assert.equal(args[0], 'image');
      return {
        code: null,
        error: 'synthetic backend unavailable',
        stdout: '',
        stderr: '',
        durationMs: 1,
      };
    },
  });
  own(t, outputRun.directory);
  assert.equal(outputRun.status, 'unavailable');
  const evidence = JSON.parse(await readFile(join(outputRun.directory, 'execution.json'), 'utf8'));
  assert.deepEqual(
    evidence.installs.map((item) => item.name),
    ['dep-shared', 'dep-left', 'dep-right', 'java-performance'],
  );
  assert.deepEqual(evidence.omittedRequiredDependencies, []);
  assert.equal(
    await readFile(join(outputRun.directory, 'installed/dep-shared/data.txt'), 'utf8'),
    'frozen shared bytes',
  );
  assert.deepEqual(
    [...(await readTree(join(outputRun.directory, 'input')))].map(([path]) => path).sort(),
    ['request.md', 'workspace/output-contract.md'],
  );
});

test('freezing again records a changed dependency independently from the target snapshot', async (t) => {
  const state = await graph(t);
  const first = await freeze(t, state);
  await writePackage(state.catalog, 'dep-shared', {
    version: '1.0.1',
    extraFiles: { 'data.txt': 'new bytes' },
  });
  const second = await freeze(t, state);
  assert.deepEqual(first.run.skill, second.run.skill);
  assert.notEqual(
    first.run.packageClosure.sourceSnapshot,
    second.run.packageClosure.sourceSnapshot,
  );
  assert.notEqual(first.run.inputSnapshot, second.run.inputSnapshot);
  assert.equal(first.run.packageClosure.packages[0].version, '1.0.0');
  assert.equal(second.run.packageClosure.packages[0].version, '1.0.1');
  assert.equal((await readPrepared(first.directory)).packages[0].pkg.manifest.version, '1.0.0');
});

test('required-only policy does not visit optional dependencies or suggestions', async (t) => {
  const state = await graph(t);
  await writePackage(state.catalog, 'java-performance', {
    optionalDependencies: { 'missing-optional': '^1' },
    manifestExtras: 'suggests:\n  - missing-suggestion',
  });
  const output = await freeze(t, state);
  assert.deepEqual(
    output.run.packageClosure.packages.map((item) => item.name),
    ['java-performance'],
  );
  assert.equal(
    (await readPrepared(output.directory)).packages[0].pkg.manifest.optionalDependencies[0].name,
    'missing-optional',
  );
});

test('no-skill reads no catalog and cannot accept package-source options or smuggled package inputs', async (t) => {
  const output = await prepare(defaultRoot, casePath, { condition: 'no-skill' });
  own(t, output.directory);
  assert.deepEqual(output.run.packageClosure.packages, []);
  assert.equal(output.run.packageClosure.sourceSnapshot, snapshot(new Map()));
  await assert.rejects(
    prepare(defaultRoot, casePath, {
      condition: 'no-skill',
      dependencyDirectory: join(await temporary(t), 'nonexistent'),
    }),
    /must not include a dependency directory/,
  );
  const payload = join(output.directory, 'actor/dependencies/hidden/SKILL.md');
  await mkdir(dirname(payload), { recursive: true });
  await writeFile(payload, 'hidden package');
  await resign(output);
  await assert.rejects(readPrepared(output.directory), /no-skill condition contains package/);
});

test('a missing required dependency or incompatible selected version stops preparation', async (t) => {
  const state = await graph(t);
  await rm(join(state.catalog, 'dep-shared'), { recursive: true });
  await assert.rejects(prepare(defaultRoot, casePath, state.options), /dep-shared/);
  await writePackage(state.catalog, 'dep-shared', { version: '2.0.0' });
  await assert.rejects(prepare(defaultRoot, casePath, state.options), {
    code: 'ASK_DEPENDENCY_CONFLICT',
  });
});

test('production resolver rejects a transitive conflict and a required cycle', async (t) => {
  const state = await graph(t);
  await writePackage(state.catalog, 'dep-right', { dependencies: { 'dep-shared': '^2' } });
  await assert.rejects(prepare(defaultRoot, casePath, state.options), {
    code: 'ASK_DEPENDENCY_CONFLICT',
  });
  await writePackage(state.catalog, 'dep-right', { dependencies: { 'java-performance': '^1' } });
  await assert.rejects(prepare(defaultRoot, casePath, state.options), {
    code: 'ASK_DEPENDENCY_CYCLE',
  });
});

test('a revised target overrides the catalog target and cannot be silently substituted', async (t) => {
  const state = await graph(t);
  const revisedRoot = join(state.root, 'revision');
  const revised = await writePackage(revisedRoot, 'java-performance', {
    version: '9.0.0',
    dependencies: { 'dep-shared': '^1' },
  });
  state.options.skillDirectory = revised;
  const output = await freeze(t, state);
  assert.equal(output.run.skill.version, '9.0.0');
  assert.deepEqual(
    output.run.packageClosure.packages.map((item) => item.name),
    ['dep-shared', 'java-performance'],
  );
  await writePackage(state.catalog, 'dep-shared', { dependencies: { 'java-performance': '^1' } });
  // The production resolver diagnoses this back-edge before reconsidering its conflicting range.
  await assert.rejects(prepare(defaultRoot, casePath, state.options), {
    code: 'ASK_DEPENDENCY_CYCLE',
  });
});

test('unsafe dependency names, linked package roots and hardlinked payloads never reach an actor snapshot', async (t) => {
  const state = await graph(t);
  await writePackage(state.catalog, 'dep-shared', { dependencies: { '../outside': '^1' } });
  await assert.rejects(prepare(defaultRoot, casePath, state.options));
  await rm(join(state.catalog, 'dep-shared'), { recursive: true });
  const outside = await writePackage(join(state.root, 'outside'), 'dep-shared');
  await symlink(outside, join(state.catalog, 'dep-shared'), 'junction');
  await assert.rejects(prepare(defaultRoot, casePath, state.options), { code: 'ASK_UNSAFE_PATH' });
  await rm(join(state.catalog, 'dep-shared'), { recursive: true });
  await writePackage(state.catalog, 'dep-shared');
  await link(join(state.catalog, 'dep-shared/SKILL.md'), join(state.root, 'linked-copy.md'));
  await assert.rejects(prepare(defaultRoot, casePath, state.options), { code: 'ASK_UNSAFE_PATH' });
});

test('the selected dependency package must have the requested identity and skill kind', async (t) => {
  const state = await graph(t);
  const other = buildPackage({ name: 'wrong-name', version: '1.0.0' });
  for (const file of other.files)
    await writeFile(join(state.catalog, 'dep-shared', file.path), file.bytes);
  await assert.rejects(prepare(defaultRoot, casePath, state.options), /does not own/);
  await rm(join(state.catalog, 'dep-shared'), { recursive: true });
  await writePackage(state.catalog, 'dep-shared', { kind: 'command' });
  await assert.rejects(prepare(defaultRoot, casePath, state.options), /skill packages only/);
});

test('every dependency must support the selected adapter before installation or Docker access', async (t) => {
  const state = await graph(t);
  await writePackage(state.catalog, 'dep-shared', { agents: ['claude-code'] });
  const output = await freeze(t, state);
  const runtimeFile = join(state.root, 'runtime.json');
  await writeFile(
    runtimeFile,
    json({
      schemaVersion: 1,
      image: `sha256:${'a'.repeat(64)}`,
      agent: 'codex',
      purpose: 'calibration',
      model: null,
      client: { name: 'fixture-client', version: '1', versionCommand: ['/fixture', '--version'] },
      command: ['/fixture'],
    }),
  );
  let calls = 0;
  await assert.rejects(
    execute(output.directory, runtimeFile, {
      transport: async () => {
        calls++;
        throw Error('must not run');
      },
    }),
    /dep-shared does not declare compatibility/,
  );
  assert.equal(calls, 0);
});

test('dependency collection is bounded across packages, including aggregate payload size', async (t) => {
  const root = await temporary(t);
  const catalog = join(root, 'catalog');
  const target = await writePackage(catalog, 'java-performance', {
    dependencies: { 'node-0': '^1' },
  });
  for (let i = 0; i < 64; i++)
    await writePackage(catalog, `node-${i}`, {
      dependencies: i < 63 ? { [`node-${i + 1}`]: '^1' } : {},
    });
  const options = { condition: 'revised', skillDirectory: target, dependencyDirectory: catalog };
  await assert.rejects(prepare(defaultRoot, casePath, options), /exceeds 64 packages/);
  await writePackage(catalog, 'java-performance', {
    dependencies: Object.fromEntries(Array.from({ length: 8 }, (_, i) => [`large-${i}`, '^1'])),
  });
  for (let i = 0; i < 8; i++)
    await writePackage(catalog, `large-${i}`, {
      extraFiles: { 'payload.txt': 'x'.repeat(1024 * 1024) },
    });
  await assert.rejects(prepare(defaultRoot, casePath, options), /tree exceeds 8388608 bytes/);
});

test('frozen hashes, package identities and declared file inventories cannot drift', async (t) => {
  const state = await graph(t);
  const output = await freeze(t, state);
  const data = join(output.directory, 'actor/dependencies/dep-shared/data.txt');
  await writeFile(data, 'tampered');
  await assert.rejects(readPrepared(output.directory), /Actor input snapshot changed/);
  await resign(output);
  await rewriteRun(output, (run) => {
    run.packageClosure.packages[0].version = '99.0.0';
  });
  await assert.rejects(readPrepared(output.directory), /identity or declared files differ/);
  await rewriteRun(output, (run) => {
    run.packageClosure.packages[0].version = '1.0.0';
  });
  await writeFile(
    join(output.directory, 'actor/dependencies/dep-shared/undeclared-answer.md'),
    'must not export',
  );
  await resign(output);
  await assert.rejects(readPrepared(output.directory), /identity or declared files differ/);
});

test('self-consistent hashes cannot conceal missing, extra, duplicate or misordered packages', async (t) => {
  const state = await graph(t);
  const original = await freeze(t, state);
  const runBytes = await readFile(join(original.directory, 'run.json'));
  for (const mutate of [
    (run) => {
      run.packageClosure.packages.push(run.packageClosure.packages[0]);
    },
    (run) => {
      run.packageClosure.packages.reverse();
    },
    (run) => {
      run.packageClosure.packages.pop();
    },
  ]) {
    await writeFile(join(original.directory, 'run.json'), runBytes);
    await rewriteRun(original, mutate);
    await assert.rejects(readPrepared(original.directory));
  }
  await writeFile(join(original.directory, 'run.json'), runBytes);
  await rm(join(original.directory, 'actor/dependencies/dep-shared'), { recursive: true });
  await resign(original, (run) => {
    run.packageClosure.packages = run.packageClosure.packages.filter(
      (item) => item.name !== 'dep-shared',
    );
  });
  await assert.rejects(readPrepared(original.directory), { code: 'ASK_DEPENDENCY_CONFLICT' });
  const extra = await freeze(t, state);
  const directory = await writePackage(join(extra.directory, 'actor/dependencies'), 'unrelated');
  const files = await readTree(directory);
  await resign(extra, (run) => {
    run.packageClosure.packages.unshift({
      name: 'unrelated',
      version: '1.0.0',
      sourceSnapshot: snapshot(files),
    });
  });
  await assert.rejects(readPrepared(extra.directory), /exact dependency-first closure/);
});

test('a resigned dependency version must still satisfy every frozen manifest range', async (t) => {
  const state = await graph(t);
  const output = await freeze(t, state);
  await writePackage(join(output.directory, 'actor/dependencies'), 'dep-shared', {
    version: '2.0.0',
    extraFiles: { 'data.txt': 'replacement bytes' },
  });
  await resign(output, (run) => {
    run.packageClosure.packages[0].version = '2.0.0';
  });
  await assert.rejects(readPrepared(output.directory), { code: 'ASK_DEPENDENCY_CONFLICT' });
});

test('legacy v1 results remain assessable but cannot execute without a new preparation', async (t) => {
  const root = await temporary(t);
  const output = await prepare(defaultRoot, casePath, { condition: 'no-skill' });
  own(t, output.directory);
  await rewriteRun(output, (run) => {
    delete run.packageClosure;
  });
  const legacy = await readPrepared(output.directory);
  assert.equal(validateContract('run', legacy.run).ok, true);
  assert.equal(legacy.packages, null);
  const assessed = await assess(output.directory, root);
  own(t, assessed.directory);
  assert.equal(assessed.result.status, 'not-executed');
  assert.ok(assessed.result.limitations.some((item) => item.includes('legacy run')));
  let calls = 0;
  await assert.rejects(
    execute(output.directory, join(root, 'runtime.json'), {
      transport: async () => {
        calls++;
        throw Error('must not run');
      },
    }),
    /legacy run.*prepare it again/,
  );
  assert.equal(calls, 0);
});

test('CLI accepts an explicit dependency catalog and preserves the resolution-conflict exit code', async (t) => {
  const state = await graph(t);
  const isolated = await temporary(t);
  const env = Object.fromEntries(
    ['SystemRoot', 'WINDIR', 'COMSPEC', 'PATHEXT']
      .filter((key) => process.env[key] !== undefined)
      .map((key) => [key, process.env[key]]),
  );
  Object.assign(env, {
    HOME: isolated,
    USERPROFILE: isolated,
    CODEX_HOME: join(isolated, '.codex'),
    CLAUDE_CONFIG_DIR: join(isolated, '.claude'),
    AGENT_SKILLS_HOME: join(isolated, '.agent-skills'),
    TEMP: isolated,
    TMP: isolated,
    TMPDIR: isolated,
    PATH: '',
  });
  const args = [
    cli,
    'prepare',
    casePath,
    '--condition',
    'revised',
    '--skill-dir',
    state.target,
    '--dependency-dir',
    state.catalog,
  ];
  const first = spawnSync(process.execPath, args, {
    encoding: 'utf8',
    env,
    cwd: isolated,
    timeout: 10000,
    windowsHide: true,
  });
  assert.equal(first.status, 0, first.stderr);
  const output = JSON.parse(first.stdout);
  assert.equal(dirname(output.directory), isolated);
  assert.equal(output.run.packageClosure.packages.length, 4);
  await writePackage(state.catalog, 'dep-shared', { version: '2.0.0' });
  const failed = spawnSync(process.execPath, args, {
    encoding: 'utf8',
    env,
    cwd: isolated,
    timeout: 10000,
    windowsHide: true,
  });
  assert.equal(failed.status, 4);
  assert.equal(JSON.parse(failed.stderr).code, 'ASK_DEPENDENCY_CONFLICT');
});
