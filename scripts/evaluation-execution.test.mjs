import assert from 'node:assert/strict';
import { Buffer } from 'node:buffer';
import { cp, mkdir, mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { basename, join, resolve } from 'node:path';
import { test } from 'node:test';
import { URL } from 'node:url';
import { buildPackage } from '@jvm-expert/core/testing';
import { validateContract } from './evaluation/contracts.mjs';
import {
  decodeOutputs,
  execute,
  qualify,
  validateContainer,
  validateGuest,
  validateImage,
} from './evaluation/executor.mjs';
import { capture } from './evaluation/process.mjs';
import { digest, readTree } from './evaluation/files.mjs';
import { assess, defaultRoot, prepare } from './evaluation/runner.mjs';
import { reviewAssessment } from './evaluation/review.mjs';
import { loadSeccompProfile } from './evaluation/seccomp.mjs';

const imageId = `sha256:${'a'.repeat(64)}`;
const containerId = 'b'.repeat(64);
const json = (value) => Buffer.from(`${JSON.stringify(value)}\n`);
const runtime = () => ({
  schemaVersion: 1,
  image: imageId,
  agent: 'codex',
  purpose: 'calibration',
  model: null,
  client: {
    name: 'synthetic-test',
    version: 'v22.21.1',
    versionCommand: ['/usr/local/bin/node', '--version'],
  },
  command: ['/usr/local/bin/node', '-e', 'process.exit(0)'],
});
const imageInfo = () => ({
  Id: imageId,
  Os: 'linux',
  Architecture: 'amd64',
  Config: { Env: ['PATH=/usr/local/bin:/usr/bin:/bin'], Volumes: null },
  RepoDigests: [],
});
const guest = () => ({
  protocol: 1,
  status: 'completed',
  reason: null,
  probe: { checks: Array.from({ length: 12 }, (_, i) => ({ name: `synthetic-${i}`, pass: true })) },
  version: { code: 0, stdout: 'v22.21.1\n', stderr: '', reason: null },
  actor: {
    code: 0,
    signal: null,
    reason: null,
    durationMs: 4,
    stdout: '{"actorClaim":"passed"}\n',
    stderr: '',
  },
  files: [{ path: 'answer.txt', base64: Buffer.from('synthetic output').toString('base64') }],
  trace: [{ type: 'actor-start' }, { type: 'actor-stop', code: 0 }],
});

function inspected(args) {
  const value = (flag) => args[args.indexOf(flag) + 1];
  const mounts = args
    .flatMap((arg, i) => (arg === '--mount' ? [args[i + 1]] : []))
    .map((spec) => {
      const fields = Object.fromEntries(
        spec.split(',').map((part) => {
          const at = part.indexOf('=');
          return at === -1 ? [part, ''] : [part.slice(0, at), part.slice(at + 1)];
        }),
      );
      return {
        Type: 'bind',
        Source: fields.source,
        Target: fields.target,
        ReadOnly: true,
        BindOptions: { Propagation: 'rprivate' },
      };
    });
  return {
    Id: containerId,
    Image: imageId,
    State: { Status: 'created' },
    Config: {
      User: '0:0',
      WorkingDir: '/work',
      Tty: false,
      Labels: { 'agent-skills.evaluation': value('--name') },
      Entrypoint: ['/usr/local/bin/node'],
      Cmd: ['/harness/guest.mjs'],
    },
    HostConfig: {
      NetworkMode: 'none',
      ReadonlyRootfs: true,
      Privileged: false,
      CapAdd: ['CAP_KILL', 'CAP_SETUID', 'CAP_SETGID'],
      CapDrop: ['ALL'],
      SecurityOpt: args.flatMap((arg, i) => (arg === '--security-opt' ? [args[i + 1]] : [])),
      PidMode: '',
      IpcMode: 'private',
      CgroupnsMode: 'private',
      UTSMode: '',
      UsernsMode: '',
      Memory: 536870912,
      MemorySwap: 536870912,
      NanoCpus: 1e9,
      PidsLimit: 64,
      LogConfig: { Type: 'none' },
      Mounts: mounts,
      Tmpfs: Object.fromEntries(
        args
          .flatMap((arg, i) => (arg === '--tmpfs' ? [args[i + 1]] : []))
          .map((spec) => {
            const at = spec.indexOf(':');
            return [spec.slice(0, at), spec.slice(at + 1)];
          }),
      ),
    },
    Mounts: mounts.map((item) => ({
      Type: 'bind',
      Source: item.Source,
      Destination: item.Target,
      RW: false,
    })),
  };
}

function fakeDocker(options = {}) {
  const calls = [];
  let info;
  const transport = async (command, args) => {
    assert.equal(command, 'docker', 'Never execute the actor command on the host');
    calls.push(args);
    const response = { code: 0, error: null, stdout: '', stderr: '', durationMs: 1 };
    if (args[0] === 'image') response.stdout = JSON.stringify(options.image ?? imageInfo());
    if (args[0] === 'create') {
      info = inspected(args);
      info.HostConfig.SecurityOpt = await Promise.all(
        info.HostConfig.SecurityOpt.map(async (option) =>
          option.startsWith('seccomp=')
            ? `seccomp=${JSON.stringify(JSON.parse(await readFile(option.slice(8), 'utf8')))}`
            : option,
        ),
      );
      options.mutateContainer?.(info);
      response.stdout = `${containerId}\n`;
    }
    if (args[0] === 'inspect') response.stdout = JSON.stringify(info);
    if (args[0] === 'start') response.stdout = JSON.stringify(options.guest ?? guest());
    if (options.errorAt === args[0]) Object.assign(response, { code: null, error: 'deadline' });
    if (options.throwAt === args[0]) throw new Error('transport unavailable');
    return response;
  };
  return { calls, transport };
}

async function temp(t) {
  const directory = await mkdtemp(join(tmpdir(), 'agent-skills-execution-test-'));
  t.after(() => rm(directory, { recursive: true, force: true }));
  return directory;
}

function own(t, directory) {
  assert.equal(resolve(directory, '..'), resolve(tmpdir()));
  assert.match(basename(directory), /^agent-skills-(eval|assessment|execution)-/);
  t.after(() => rm(directory, { recursive: true, force: true }));
}

// Exercise transitive ownership and tamper detection independently of the
// current Java package in the production catalog.
async function executionCatalog(directory) {
  const catalog = join(directory, 'catalog');
  const graph = [
    ['java', ['queueing-models', 'universal-scalability-law']],
    ['queueing-models', ['littles-law-and-queueing', 'universal-scalability-law']],
    ['universal-scalability-law', ['littles-law-and-queueing', 'load-testing-advanced']],
    ['littles-law-and-queueing', []],
    ['load-testing-advanced', ['coordinated-omission', 'load-testing']],
    ['load-testing', []],
    ['coordinated-omission', ['latency-statistics']],
    ['latency-statistics', []],
  ];
  for (const [name, required] of graph) {
    const dependencies = required.length
      ? Object.fromEntries(required.map((dep) => [dep, '^1']))
      : undefined;
    const pkg = buildPackage({ name, version: '1.0.0', dependencies });
    const folder = join(catalog, name);
    await mkdir(folder, { recursive: true });
    for (const file of pkg.files) await writeFile(join(folder, file.path), file.bytes);
  }
  return { skillDirectory: join(catalog, 'java'), dependencyDirectory: catalog };
}

async function setup(t, condition = 'no-skill', requirements, catalogOptions = {}) {
  const directory = await temp(t);
  let root = defaultRoot;
  if (requirements !== undefined) {
    root = join(directory, 'evals');
    await cp(defaultRoot, root, { recursive: true });
    const casePath = join(root, 'cases/capacity-planning/resource-cpu.json');
    const definition = JSON.parse(await readFile(casePath, 'utf8'));
    Object.assign(definition.requirements, requirements);
    await writeFile(casePath, json(definition));
  }
  const prepared = await prepare(root, 'cases/capacity-planning/resource-cpu.json', {
    condition,
    ...catalogOptions,
  });
  own(t, prepared.directory);
  const file = join(directory, 'runtime.json');
  await writeFile(file, json(runtime()));
  return { directory, prepared, file };
}

async function run(t, state, options, operation = execute) {
  const docker = fakeDocker(options);
  const result = await operation(state.prepared.directory, state.file, {
    transport: docker.transport,
  });
  own(t, result.directory);
  const evidence = JSON.parse(await readFile(join(result.directory, 'execution.json'), 'utf8'));
  return { result, evidence, ...docker };
}

test('runtime requires immutable image identity, declared purpose and an explicit version', () => {
  assert.equal(validateContract('runtime', runtime()).ok, true);
  for (const mutate of [
    (x) => {
      x.image = 'node:latest';
    },
    (x) => {
      x.env = { API_KEY: 'do-not-import' };
    },
    (x) => {
      x.model = 'some-model';
    },
    (x) => {
      x.purpose = 'offline-client';
    },
    (x) => {
      delete x.client.version;
    },
    (x) => {
      x.command.push('\0');
    },
  ]) {
    const value = runtime();
    mutate(value);
    assert.equal(validateContract('runtime', value).ok, false);
  }
});

test('isolated agent state is writable by the actor while the installed catalog stays readonly', async (t) => {
  for (const [agent, stateRoot] of [
    ['codex', '/home/actor/.codex'],
    ['claude-code', '/home/actor/.claude'],
  ]) {
    const state = await setup(t);
    await writeFile(state.file, json({ ...runtime(), agent }));
    const { result, calls } = await run(t, state);
    const args = calls.find((args) => args[0] === 'create');
    const info = inspected(args);
    const job = JSON.parse(await readFile(join(result.directory, 'harness/job.json'), 'utf8'));
    assert.equal(
      info.HostConfig.Tmpfs[stateRoot],
      `rw,nosuid,nodev,noexec,size=32m,uid=${job.actorUid},gid=${job.actorUid},mode=700`,
    );
    assert.deepEqual(job.stateDirectories, ['/home/actor', stateRoot]);
    assert.equal(job.skillRoot, `${stateRoot}/skills`);
    assert.equal(
      info.HostConfig.Mounts.find((mount) => mount.Target === job.skillRoot).ReadOnly,
      true,
    );
    const mounts = info.HostConfig.Mounts.map((mount) => ({
      source: mount.Source,
      target: mount.Target,
    }));
    const name = info.Config.Labels['agent-skills.evaluation'];
    for (const target of [job.skillRoot, `${stateRoot}/unexpected`, '/outside-home']) {
      const changed = globalThis.structuredClone(info);
      changed.HostConfig.Tmpfs[target] = changed.HostConfig.Tmpfs[stateRoot];
      assert.throws(
        () => validateContainer(changed, name, { ...runtime(), agent }, mounts),
        /Unexpected writable filesystems/,
      );
    }
    const changed = globalThis.structuredClone(info);
    changed.Mounts.find((mount) => mount.Destination === job.skillRoot).RW = true;
    assert.throws(
      () => validateContainer(changed, name, { ...runtime(), agent }, mounts),
      /Effective mount source mismatch/,
    );
  }
});

async function nativeSetup(t, requirements) {
  const state = await setup(t, 'no-skill', requirements);
  const config = {
    ...runtime(),
    purpose: 'offline-client',
    model: 'synthetic-model',
    telemetry: { format: 'codex-app-server-v2-journal' },
    client: {
      name: 'codex',
      version: 'codex-cli 0.172.0',
      versionCommand: ['/pinned-client', '--version'],
    },
  };
  await writeFile(state.file, json(config));
  const sample = guest();
  sample.qualification = {
    code: 0,
    signal: null,
    reason: null,
    durationMs: 3,
    stdout: 'synthetic qualification journal\n',
    stderr: '',
    serverStdoutBase64: Buffer.from('synthetic qualification reply\n').toString('base64'),
    bridge: {
      kind: 'native-stdio',
      purpose: 'command-qualification',
      complete: true,
      commandExitCode: 0,
      clientTurns: 0,
      reportedTokens: null,
      stop: null,
    },
  };
  sample.version.stdout = config.client.version;
  sample.actor.stdout = await readFile(
    new URL('../packages/adapter-codex/test/fixtures/app-server-0.172.0.jsonl', import.meta.url),
    'utf8',
  );
  return { ...state, config, sample };
}

async function qualificationSetup(t) {
  const state = await nativeSetup(t);
  Object.assign(state.config, {
    purpose: 'native-qualification',
    model: null,
    nativeBridge: true,
    command: ['/pinned-client', 'app-server', '--listen', 'stdio://'],
  });
  await writeFile(state.file, json(state.config));
  Object.assign(state.sample, {
    status: 'qualified',
    actor: null,
    files: [],
    trace: [{ type: 'qualification-start' }, { type: 'qualification-pass' }],
  });
  return state;
}

test('qualification runtime requires a native bridge and forbids a model', async (t) => {
  const state = await qualificationSetup(t);
  assert.equal(validateContract('runtime', state.config).ok, true);
  for (const mutate of [
    (x) => {
      x.model = 'unexpected-model';
    },
    (x) => {
      delete x.nativeBridge;
    },
    (x) => {
      delete x.telemetry;
    },
    (x) => {
      x.purpose = 'calibration';
    },
  ]) {
    const config = globalThis.structuredClone(state.config);
    mutate(config);
    assert.equal(validateContract('runtime', config).ok, false);
  }
});

test('standalone qualification records its own hashed evidence without a model observation', async (t) => {
  const state = await qualificationSetup(t);
  const { result, evidence } = await run(t, state, { guest: state.sample }, qualify);
  assert.equal(result.status, 'qualified');
  assert.equal(result.observation, undefined);
  const report = JSON.parse(await readFile(result.qualification, 'utf8'));
  assert.equal(validateContract('qualification', report).ok, true);
  assert.equal(report.status, 'qualified');
  assert.equal(report.evidenceTrust, 'unverified-import');
  assert.equal(report.runtimeSnapshot, digest(await readFile(state.file)));
  assert.equal(
    report.execution.sha256,
    digest(await readFile(join(result.directory, 'execution.json'))),
  );
  const raw = report.artifacts.find(
    (file) => file.path === 'harness/qualification-native-server-stdout.bin',
  );
  assert.equal(raw.sha256, digest(await readFile(join(result.artifacts, raw.path))));
  assert.equal(evidence.guest.actor, null);
  assert.equal(evidence.native, null);
  assert.equal(evidence.cleanup.code, 0);
  assert.equal(evidence.runtime.model, null);
  await assert.rejects(readFile(join(result.directory, 'observation.json')), { code: 'ENOENT' });
  const assessed = await assess(state.prepared.directory, result.artifacts);
  own(t, assessed.directory);
  assert.equal(assessed.result.status, 'not-executed');
  assert.equal(validateContract('observation', report).ok, false);
});

test('explicit nested namespace profile is staged, inspected and bound to qualification evidence', async (t) => {
  const state = await qualificationSetup(t);
  state.config.seccompProfile = 'nested-userns-v1';
  await writeFile(state.file, json(state.config));
  const { result, evidence, calls } = await run(t, state, { guest: state.sample }, qualify);
  assert.equal(result.status, 'qualified');
  assert.equal(evidence.seccomp.id, 'nested-userns-v1');
  const bytes = await readFile(join(result.directory, 'harness/seccomp.json'));
  assert.equal(evidence.seccomp.sha256, digest(bytes));
  assert.equal(
    evidence.seccomp.sha256,
    'sha256:24ba9b972d6d8dac8fb3cc3d2b2733c8460d9a46e9b58a0bff8fc0c900d64fc0',
    'A changed syscall policy requires a new profile version',
  );
  const policy = JSON.parse(bytes);
  assert.equal(policy.defaultAction, 'SCMP_ACT_ERRNO');
  assert.equal(policy.defaultErrnoRet, 1);
  assert.equal(evidence.guest.actor, null);
  assert.equal(evidence.cleanup.code, 0);
  assert.equal(calls.filter((args) => args[0] === 'create').length, 1);
});

test('unknown profiles cannot reach Docker and an altered effective profile cannot start', async (t) => {
  const state = await qualificationSetup(t);
  const docker = fakeDocker();
  for (const profile of ['unconfined', '/tmp/actor-policy.json', 'nested-userns-v2']) {
    await writeFile(state.file, json({ ...state.config, seccompProfile: profile }));
    await assert.rejects(
      qualify(state.prepared.directory, state.file, { transport: docker.transport }),
      /runtime/,
    );
  }
  assert.equal(docker.calls.length, 0);
  state.config.seccompProfile = 'nested-userns-v1';
  await writeFile(state.file, json(state.config));
  for (const change of ['missing', 'unconfined', 'extra', 'allow-all', 'extra-syscall']) {
    const { result, evidence, calls } = await run(
      t,
      state,
      {
        guest: state.sample,
        mutateContainer(info) {
          const options = info.HostConfig.SecurityOpt;
          const index = options.findIndex((option) => option.startsWith('seccomp='));
          if (change === 'missing') options.splice(index, 1);
          else if (change === 'unconfined') options[index] = 'seccomp=unconfined';
          else if (change === 'extra') options.push('apparmor=unconfined');
          else {
            const policy = JSON.parse(options[index].slice(8));
            if (change === 'allow-all') policy.defaultAction = 'SCMP_ACT_ALLOW';
            else policy.syscalls.push({ names: ['setns'], action: 'SCMP_ACT_ALLOW' });
            options[index] = `seccomp=${JSON.stringify(policy)}`;
          }
        },
      },
      qualify,
    );
    assert.equal(result.status, 'unavailable', change);
    assert.match(result.reason, /execution boundary/);
    assert.equal(evidence.guest, null);
    assert.equal(evidence.cleanup.code, 0);
    assert.equal(
      calls.some((args) => args[0] === 'start'),
      false,
    );
  }
});

test('nested namespace profile rejects unsupported image architecture before creating a container', async (t) => {
  const state = await qualificationSetup(t);
  await writeFile(state.file, json({ ...state.config, seccompProfile: 'nested-userns-v1' }));
  const { result, evidence, calls } = await run(
    t,
    state,
    {
      image: { ...imageInfo(), Architecture: 'arm64' },
      guest: state.sample,
    },
    qualify,
  );
  assert.equal(result.status, 'unavailable');
  assert.match(result.reason, /amd64/);
  assert.equal(evidence.guest, null);
  assert.equal(
    calls.some((args) => args[0] === 'create'),
    false,
  );
});

test('failed native qualification never retries with a different syscall policy', async (t) => {
  const state = await qualificationSetup(t);
  const denied = globalThis.structuredClone(state.sample);
  Object.assign(denied, { status: 'failed', reason: 'Native sandbox qualification failed' });
  Object.assign(denied.qualification, { code: null, reason: 'native-sandbox-probe-failed' });
  Object.assign(denied.qualification.bridge, {
    complete: false,
    commandExitCode: 1,
    stop: 'native-sandbox-probe-failed',
  });
  for (const profile of [undefined, 'nested-userns-v1']) {
    await writeFile(state.file, json({ ...state.config, seccompProfile: profile }));
    const { result, evidence, calls } = await run(t, state, { guest: denied }, qualify);
    assert.equal(result.status, 'unavailable');
    assert.equal(evidence.seccomp?.id, profile);
    assert.equal(calls.filter((args) => args[0] === 'create').length, 1);
    assert.equal(calls.filter((args) => args[0] === 'start').length, 1);
    assert.equal(evidence.guest.actor, null);
    assert.equal(evidence.cleanup.code, 0);
  }
});

test('default and explicit syscall policies cannot be interchanged during container inspection', async (t) => {
  const state = await qualificationSetup(t);
  state.config.seccompProfile = 'nested-userns-v1';
  await writeFile(state.file, json(state.config));
  const { evidence } = await run(t, state, { guest: state.sample }, qualify);
  const mounts = evidence.container.HostConfig.Mounts.map((item) => ({
    source: item.Source,
    target: item.Target,
  }));
  const profile = await loadSeccompProfile(state.config);
  assert.throws(
    () => validateContainer(evidence.container, evidence.name, state.config, mounts),
    /not loaded/,
  );
  const config = { ...state.config };
  delete config.seccompProfile;
  assert.throws(
    () => validateContainer(evidence.container, evidence.name, config, mounts, profile),
    /not loaded/,
  );
  assert.throws(
    () => validateContainer(evidence.container, evidence.name, config, mounts),
    /execution boundary/,
  );
});

test('qualification and task execution purposes cannot be interchanged before Docker access', async (t) => {
  const state = await qualificationSetup(t);
  const docker = fakeDocker();
  await assert.rejects(
    execute(state.prepared.directory, state.file, { transport: docker.transport }),
    /qualify/,
  );
  state.config.purpose = 'offline-client';
  state.config.model = 'synthetic-model';
  await writeFile(state.file, json(state.config));
  await assert.rejects(
    qualify(state.prepared.directory, state.file, { transport: docker.transport }),
    /native-qualification/,
  );
  assert.equal(docker.calls.length, 0);
});

test('standalone qualification rejects task output, missing probes and fabricated success', async (t) => {
  const state = await qualificationSetup(t);
  for (const mutate of [
    (x) => {
      x.actor = guest().actor;
      x.status = 'completed';
    },
    (x) => {
      x.trace.push({ type: 'actor-start' });
    },
    (x) => {
      x.files = guest().files;
    },
    (x) => {
      x.probe.checks = [];
    },
    (x) => {
      x.qualification = null;
    },
    (x) => {
      x.qualification.bridge.complete = false;
    },
  ]) {
    const sample = globalThis.structuredClone(state.sample);
    mutate(sample);
    const { result } = await run(t, state, { guest: sample }, qualify);
    assert.equal(result.status, 'failed');
    assert.equal(JSON.parse(await readFile(result.qualification, 'utf8')).status, 'failed');
    assert.equal(result.observation, undefined);
  }
});

test('standalone qualification preserves sandbox and cleanup failures in distinct outcomes', async (t) => {
  const state = await qualificationSetup(t);
  const denied = globalThis.structuredClone(state.sample);
  denied.status = 'failed';
  denied.reason = 'Native sandbox qualification failed: namespace denied';
  denied.qualification.code = null;
  denied.qualification.reason = 'native-sandbox-probe-failed';
  denied.qualification.bridge.complete = false;
  for (const [options, expected] of [
    [{ guest: denied }, 'unavailable'],
    [{ guest: state.sample, errorAt: 'rm' }, 'failed'],
    [{ errorAt: 'image' }, 'unavailable'],
  ]) {
    const { result } = await run(t, state, options, qualify);
    const report = JSON.parse(await readFile(result.qualification, 'utf8'));
    assert.equal(result.status, expected);
    assert.equal(report.status, expected);
    assert.notEqual(report.reason, null);
    assert.equal(validateContract('qualification', { ...report, status: 'completed' }).ok, false);
  }
});

test('native capture retains raw journal, failed tools and reported totals without claiming activation', async (t) => {
  const state = await nativeSetup(t);
  const { result, evidence } = await run(t, state, { guest: state.sample });
  assert.equal(result.status, 'completed');
  assert.equal(evidence.native.evidenceTrust, 'unverified-import');
  assert.equal(evidence.native.tools[0].exitCode, 2);
  const observation = JSON.parse(await readFile(result.observation, 'utf8'));
  assert.deepEqual(observation.usage, {
    inputTokens: 100,
    outputTokens: 20,
    cachedTokens: 40,
    durationMs: 4,
  });
  assert.deepEqual(observation.activation, {
    available: null,
    selected: null,
    executed: null,
    evidence: null,
  });
  const raw = await readFile(join(result.artifacts, observation.nativeTrace.rawPath));
  assert.equal(raw.toString(), state.sample.actor.stdout);
  assert.equal(digest(raw), observation.nativeTrace.rawSha256);
  const assessed = await assess(state.prepared.directory, result.artifacts, result.observation);
  own(t, assessed.directory);
  assert.equal(
    assessed.result.status,
    'artifact-fail',
    'Missing artifacts fail independently from native telemetry',
  );
  assert.equal(assessed.result.evidenceTrust, 'unverified-import');
});

test('a malformed or truncated native journal cannot retain a completed process status', async (t) => {
  for (const text of ['{"actorClaim":"success"}\n', '{', '']) {
    const state = await nativeSetup(t);
    state.sample.actor.stdout = text;
    const { result, evidence } = await run(t, state, { guest: state.sample });
    assert.equal(result.status, 'failed');
    assert.match(result.reason, /native trace/);
    assert.equal(evidence.cleanup.code, 0);
    assert.equal(await readFile(join(result.artifacts, 'harness/stdout.txt'), 'utf8'), text);
  }
});

test('native budgets are checked after capture without counting cached input twice', async (t) => {
  for (const [maxTokens, expected] of [
    [120, 'completed'],
    [119, 'failed'],
  ]) {
    const state = await nativeSetup(t, { maxTokens });
    const { result } = await run(t, state, { guest: state.sample });
    assert.equal(result.status, expected);
    if (expected === 'failed') assert.match(result.reason, /token usage exceeds/);
    const assessed = await assess(state.prepared.directory, result.artifacts, result.observation);
    own(t, assessed.directory);
    assert.equal(assessed.result.status, expected === 'failed' ? 'invalid' : 'artifact-fail');
  }
});

test('a missing native usage report stays null and fails a declared token budget', async (t) => {
  const state = await nativeSetup(t, { maxTokens: 120 });
  state.sample.actor.stdout = state.sample.actor.stdout
    .split('\n')
    .filter((line) => !line.includes('thread/tokenUsage/updated') || line.includes('agentMessage'))
    .join('\n');
  const { result, evidence } = await run(t, state, { guest: state.sample });
  assert.equal(result.status, 'failed');
  assert.equal(evidence.native.usage, null);
  assert.match(result.reason, /telemetry is unavailable/);
});

test('native observation hashes, identities and usage are checked again during assessment', async (t) => {
  const state = await nativeSetup(t);
  const { result } = await run(t, state, { guest: state.sample });
  const observation = JSON.parse(await readFile(result.observation, 'utf8'));
  for (const [mutate, expected] of [
    [
      (x) => {
        x.usage.inputTokens = 1;
      },
      /differs from the native journal/,
    ],
    [
      (x) => {
        x.nativeTrace.rawSha256 = `sha256:${'0'.repeat(64)}`;
      },
      /hash changed/,
    ],
    [
      (x) => {
        x.nativeTrace.clientVersion = 'codex-cli 0.173.0';
      },
      /No native trace interpreter/,
    ],
    [
      (x) => {
        x.environment.model = 'other-model';
      },
      /model differs/,
    ],
  ]) {
    const changed = globalThis.structuredClone(observation);
    mutate(changed);
    const file = join(state.directory, 'changed-observation.json');
    await writeFile(file, json(changed));
    const assessed = await assess(state.prepared.directory, result.artifacts, file);
    own(t, assessed.directory);
    assert.equal(assessed.result.status, 'invalid');
    assert.match(assessed.result.limitations.join(' '), expected);
  }
  await writeFile(join(result.artifacts, observation.nativeTrace.rawPath), Buffer.from('changed'));
  const assessed = await assess(state.prepared.directory, result.artifacts, result.observation);
  own(t, assessed.directory);
  assert.equal(assessed.result.status, 'invalid');
});

test('unsupported native versions and formats stop before any Docker access', async (t) => {
  const state = await nativeSetup(t);
  const docker = fakeDocker();
  for (const mutate of [
    (x) => {
      x.client.version = 'codex-cli 0.173.0';
    },
    (x) => {
      x.telemetry.format = 'unregistered';
    },
    (x) => {
      x.agent = 'claude-code';
    },
  ]) {
    const config = globalThis.structuredClone(state.config);
    mutate(config);
    await writeFile(state.file, json(config));
    await assert.rejects(
      execute(state.prepared.directory, state.file, { transport: docker.transport }),
      /No native trace interpreter/,
    );
  }
  assert.equal(docker.calls.length, 0);
  assert.equal(
    validateContract('runtime', { ...runtime(), telemetry: state.config.telemetry }).ok,
    false,
  );
});

test('native bridge stages only registered code and forwards the frozen token budget', async (t) => {
  const state = await nativeSetup(t, { maxTokens: 250 });
  state.config.nativeBridge = true;
  state.config.command = ['/pinned-client', 'app-server', '--listen', 'stdio://'];
  await writeFile(state.file, json(state.config));
  state.sample.actor.bridge = {
    kind: 'native-stdio',
    tokenStopThreshold: 250,
    complete: true,
    clientTurns: 1,
    reportedTokens: 120,
    modelTurnsEnforced: false,
    stop: null,
  };
  state.sample.actor.serverStdoutBase64 = Buffer.from('original native bytes\n').toString('base64');
  const { result, evidence } = await run(t, state, { guest: state.sample });
  assert.equal(result.status, 'completed');
  const job = JSON.parse(await readFile(join(result.directory, 'harness/job.json'), 'utf8'));
  assert.equal(job.maxTokens, 250);
  assert.equal(job.runtime.nativeBridge, true);
  const controller = await readFile(join(result.directory, 'harness/bridge-adapter.mjs'), 'utf8');
  assert.match(controller, /createSession/);
  assert.doesNotMatch(
    controller,
    /^import /m,
    'Registered controller is self-contained inside the image',
  );
  assert.equal(
    await readFile(join(result.artifacts, 'harness/native-server-stdout.bin'), 'utf8'),
    'original native bytes\n',
  );
  assert.equal(evidence.guest.actor.bridge.tokenStopThreshold, 250);
  assert.equal(evidence.guest.qualification.bridge.complete, true);
  assert.equal(
    await readFile(
      join(result.artifacts, 'harness/qualification-native-server-stdout.bin'),
      'utf8',
    ),
    'synthetic qualification reply\n',
  );
  assert.equal(Object.hasOwn(evidence.guest.actor, 'serverStdoutBase64'), false);
});

test('native actors cannot be accepted without successful standalone sandbox qualification', async (t) => {
  const state = await nativeSetup(t);
  state.config.nativeBridge = true;
  state.config.command = ['/pinned-client', 'app-server', '--listen', 'stdio://'];
  await writeFile(state.file, json(state.config));
  const valid = state.sample.qualification;
  for (const mutate of [
    (x) => {
      x.qualification = null;
    },
    (x) => {
      delete x.qualification;
    },
    (x) => {
      x.qualification.reason = 'deadline';
    },
    (x) => {
      x.qualification.code = 7;
    },
    (x) => {
      x.qualification.bridge.complete = false;
    },
    (x) => {
      x.qualification.bridge.commandExitCode = 1;
    },
    (x) => {
      x.qualification.bridge.clientTurns = 1;
    },
    (x) => {
      x.qualification.bridge.reportedTokens = 1;
    },
    (x) => {
      x.qualification.bridge.purpose = 'task';
    },
  ]) {
    state.sample.qualification = globalThis.structuredClone(valid);
    mutate(state.sample);
    const { result, evidence } = await run(t, state, { guest: state.sample });
    assert.equal(result.status, 'failed');
    assert.match(result.reason, /successful native sandbox qualification/);
    assert.equal(evidence.native, null);
    assert.equal(evidence.cleanup.code, 0);
  }
});

test('failed native qualification preserves diagnostics as unavailable without blaming the skill', async (t) => {
  const state = await nativeSetup(t);
  state.config.nativeBridge = true;
  state.config.command = ['/pinned-client', 'app-server', '--listen', 'stdio://'];
  await writeFile(state.file, json(state.config));
  Object.assign(state.sample, {
    status: 'failed',
    actor: null,
    files: [],
    reason: 'Native sandbox qualification failed before task dispatch: native-sandbox-probe-failed',
    trace: [{ type: 'qualification-start' }, { type: 'qualification-stop' }],
  });
  Object.assign(state.sample.qualification, {
    code: null,
    signal: 'SIGKILL',
    reason: 'native-sandbox-probe-failed',
    stdout: '{"result":{"exitCode":1,"stderr":"bwrap: namespace denied"}}\n',
  });
  state.sample.qualification.serverStdoutBase64 = Buffer.from(
    state.sample.qualification.stdout,
  ).toString('base64');
  Object.assign(state.sample.qualification.bridge, {
    complete: false,
    commandExitCode: 1,
    stop: 'native-sandbox-probe-failed',
  });
  const { result, evidence } = await run(t, state, { guest: state.sample });
  assert.equal(result.status, 'unavailable');
  assert.equal(evidence.native, null);
  assert.equal(evidence.cleanup.code, 0);
  assert.equal(await readFile(join(result.artifacts, 'harness/stdout.txt'), 'utf8'), '');
  assert.match(
    await readFile(
      join(result.artifacts, 'harness/qualification-native-server-stdout.bin'),
      'utf8',
    ),
    /namespace denied/,
  );
  assert.doesNotMatch(
    await readFile(join(result.artifacts, 'harness/trace.jsonl'), 'utf8'),
    /actor-start/,
  );
  const observation = JSON.parse(await readFile(result.observation, 'utf8'));
  assert.equal(observation.usage.inputTokens, null);
  assert.equal(observation.nativeTrace, undefined);
  const assessed = await assess(state.prepared.directory, result.artifacts, result.observation);
  own(t, assessed.directory);
  assert.equal(assessed.result.status, 'not-executed');
  assert.equal(assessed.result.evidenceTrust, 'unverified-import');
});

test('native bridge rejects unsupported command wiring before creating a container', async (t) => {
  const state = await nativeSetup(t);
  state.config.nativeBridge = true;
  const docker = fakeDocker();
  await writeFile(state.file, json(state.config));
  await assert.rejects(
    execute(state.prepared.directory, state.file, { transport: docker.transport }),
    /same executable/,
  );
  state.config.command = ['/other', 'app-server', '--listen', 'stdio://'];
  await writeFile(state.file, json(state.config));
  await assert.rejects(
    execute(state.prepared.directory, state.file, { transport: docker.transport }),
    /same executable/,
  );
  assert.equal(docker.calls.length, 0);
  const missing = { ...state.config };
  delete missing.telemetry;
  assert.equal(validateContract('runtime', missing).ok, false);
  assert.equal(validateContract('runtime', { ...state.config, nativeBridge: false }).ok, false);
});

test('native bridge cutoff and malformed journals keep the original stop reason and cleanup', async (t) => {
  const state = await nativeSetup(t, { maxTokens: 120 });
  state.config.nativeBridge = true;
  state.config.command = ['/pinned-client', 'app-server', '--listen', 'stdio://'];
  await writeFile(state.file, json(state.config));
  state.sample.status = 'failed';
  state.sample.reason = 'token-limit';
  state.sample.actor.code = null;
  state.sample.actor.reason = 'token-limit';
  state.sample.actor.stdout = '{truncated';
  state.sample.actor.bridge = {
    kind: 'native-stdio',
    tokenStopThreshold: 120,
    complete: false,
    clientTurns: 1,
    reportedTokens: 120,
    modelTurnsEnforced: false,
    stop: 'token-limit',
  };
  state.sample.actor.serverStdoutBase64 = Buffer.from([0xff, 0x0a]).toString('base64');
  const { result, evidence } = await run(t, state, { guest: state.sample });
  assert.equal(result.status, 'failed');
  assert.match(result.reason, /^token-limit; Invalid native trace/);
  assert.deepEqual(
    await readFile(join(result.artifacts, 'harness/native-server-stdout.bin')),
    Buffer.from([0xff, 0x0a]),
  );
  assert.equal(evidence.cleanup.code, 0);
});

test('native bridge cannot be claimed when supervisor metadata is missing or has the wrong budget', async (t) => {
  for (const bridge of [undefined, { kind: 'native-stdio', tokenStopThreshold: 1 }]) {
    const state = await nativeSetup(t);
    state.config.nativeBridge = true;
    state.config.command = ['/pinned-client', 'app-server', '--listen', 'stdio://'];
    await writeFile(state.file, json(state.config));
    state.sample.actor.bridge = bridge;
    const { result } = await run(t, state, { guest: state.sample });
    assert.equal(result.status, 'failed');
    assert.match(result.reason, /did not report the configured native bridge/);
  }
});

test('a failed isolation probe never creates native telemetry from unstarted actor output', async (t) => {
  const state = await nativeSetup(t);
  state.sample.actor = null;
  state.sample.status = 'failed';
  state.sample.reason = 'Swap is unbounded';
  state.sample.files = [];
  state.sample.probe.checks[0].pass = false;
  const { result, evidence } = await run(t, state, { guest: state.sample });
  assert.equal(result.status, 'unavailable');
  assert.equal(evidence.native, null);
  assert.equal(JSON.parse(await readFile(result.observation, 'utf8')).usage.inputTokens, null);
});

test('preflight rejects implicit image volumes, injected environment and non-Linux images', () => {
  validateImage(imageInfo(), imageId);
  for (const mutate of [
    (x) => {
      x.Config.Volumes = { '/host': {} };
    },
    (x) => {
      x.Config.Env.push('NODE_OPTIONS=--import=/malicious.mjs');
    },
    (x) => {
      x.Os = 'windows';
    },
    (x) => {
      x.Id = `sha256:${'c'.repeat(64)}`;
    },
  ]) {
    const info = imageInfo();
    mutate(info);
    assert.throws(() => validateImage(info, imageId));
  }
});

test('process transport bounds time and output, retains nonzero exits and handles a missing executable', async (t) => {
  const home = await temp(t);
  const env = Object.fromEntries(
    ['SystemRoot', 'WINDIR', 'COMSPEC', 'PATHEXT']
      .filter((key) => process.env[key] !== undefined)
      .map((key) => [key, process.env[key]]),
  );
  Object.assign(env, {
    HOME: home,
    USERPROFILE: home,
    CODEX_HOME: join(home, '.codex'),
    CLAUDE_CONFIG_DIR: join(home, '.claude'),
    AGENT_SKILLS_HOME: join(home, '.agent-skills'),
    PATH: '',
    TEMP: home,
    TMP: home,
  });
  const deadline = await capture(process.execPath, ['-e', 'setInterval(()=>{},1000)'], {
    env,
    cwd: home,
    timeoutMs: 200,
  });
  assert.equal(deadline.error, 'deadline');
  assert.ok(deadline.durationMs < 5000);
  const flood = await capture(
    process.execPath,
    ['-e', "process.stdout.write('x'.repeat(100000));setInterval(()=>{},1000)"],
    { env, cwd: home, maxBytes: 500, timeoutMs: 3000 },
  );
  assert.equal(flood.error, 'output-limit');
  assert.equal(Buffer.byteLength(flood.stdout), 500);
  const failed = await capture(
    process.execPath,
    ['-e', "console.error('intentional');process.exit(7)"],
    { env, cwd: home },
  );
  assert.equal(failed.code, 7);
  assert.match(failed.stderr, /intentional/);
  const missing = await capture(join(home, 'missing-executable'), [], { env, cwd: home });
  assert.equal(missing.code, null);
  assert.match(missing.error, /ENOENT/);
});

test('container command fixes network, mounts and resources; synthetic logs cannot claim skill activation', async (t) => {
  const state = await setup(t);
  const { result, evidence, calls } = await run(t, state);
  assert.equal(result.status, 'completed');
  const create = calls.find((args) => args[0] === 'create');
  assert.ok(create.includes('--read-only'));
  assert.equal(create[create.indexOf('--network') + 1], 'none');
  assert.equal(create[create.indexOf('--pull') + 1], 'never');
  const mounts = evidence.container.HostConfig.Mounts;
  assert.deepEqual(mounts.map((item) => item.Target).sort(), [
    '/harness',
    '/home/actor/.codex/skills',
    '/input',
  ]);
  for (const item of mounts) {
    assert.ok(item.Source.startsWith(result.directory));
    assert.equal(item.ReadOnly, true);
  }
  const input = await readTree(join(result.directory, 'input'));
  assert.deepEqual([...input.keys()].sort(), ['request.md', 'workspace/output-contract.md']);
  assert.equal(evidence.install, null);
  const observation = JSON.parse(await readFile(result.observation, 'utf8'));
  assert.equal(observation.usage.inputTokens, null);
  assert.deepEqual(observation.activation, {
    available: null,
    selected: null,
    executed: null,
    evidence: null,
  });
  assert.equal(observation.environment.model, 'calibration-no-model');
  assert.ok(observation.limitations.some((item) => item.includes('not a model trial')));
  assert.deepEqual(calls.at(-1), ['rm', '--force', containerId]);
});

test('current condition installs through the production installer in a fresh temporary root', async (t) => {
  const { result, evidence } = await run(t, await setup(t, 'current'));
  assert.equal(result.status, 'completed');
  assert.equal(evidence.install.outcome, 'installed');
  assert.equal(evidence.install.receipt.agentId, 'codex');
  assert.ok(evidence.install.directory.startsWith(join(result.directory, 'installed')));
  assert.ok(evidence.catalog.some((file) => file.path.endsWith('/SKILL.md')));
  const input = await readTree(join(result.directory, 'input'));
  assert.deepEqual([...input.keys()].sort(), ['request.md', 'workspace/output-contract.md']);
  assert.deepEqual(evidence.omittedRequiredDependencies, []);
  assert.deepEqual(
    evidence.installs.map((item) => item.name),
    ['java'],
  );
  // This historical HPA fixture exercises installation of the current package.
  // Check the complete performance reference set and the new routing guide.
  assert.ok(evidence.catalog.some((file) => file.path.endsWith('/references/performance.md')));
  assert.deepEqual(
    evidence.catalog
      .filter((file) => file.path.includes('/references/performance/'))
      .map((file) => file.path.split('/references/performance/')[1])
      .sort(),
    [
      'gc-memory.md',
      'hot-path-jit.md',
      'jmh-benchmarking.md',
      'profiling.md',
      'runtime-container.md',
      'verification.md',
    ],
  );
  assert.deepEqual(evidence.install.receipt.dependencyOf, []);
});

test('native installation records every owner in dependency-first order', async (t) => {
  const catalog = await executionCatalog(await temp(t));
  const { result, evidence } = await run(t, await setup(t, 'current', undefined, catalog));
  assert.equal(result.status, 'completed');
  assert.deepEqual(evidence.omittedRequiredDependencies, []);
  assert.deepEqual(
    evidence.installs.map((item) => [item.name, [...item.receipt.dependencyOf].sort()]),
    [
      ['littles-law-and-queueing', ['queueing-models@1.0.0', 'universal-scalability-law@1.0.0']],
      ['latency-statistics', ['coordinated-omission@1.0.0']],
      ['coordinated-omission', ['load-testing-advanced@1.0.0']],
      ['load-testing', ['load-testing-advanced@1.0.0']],
      ['load-testing-advanced', ['universal-scalability-law@1.0.0']],
      ['universal-scalability-law', ['java@1.0.0', 'queueing-models@1.0.0']],
      ['queueing-models', ['java@1.0.0']],
      ['java', []],
    ],
  );
});

test('native execution rejects an incomplete frozen dependency closure before Docker', async (t) => {
  const catalog = await executionCatalog(await temp(t));
  const state = await setup(t, 'current', undefined, catalog);
  const config = runtime();
  config.purpose = 'offline-client';
  config.model = 'explicit-offline-model';
  await writeFile(state.file, json(config));
  const runFile = join(state.prepared.directory, 'run.json');
  const incomplete = JSON.parse(await readFile(runFile, 'utf8'));
  incomplete.packageClosure.packages = incomplete.packageClosure.packages.filter(
    (item) => item.name !== 'queueing-models',
  );
  await writeFile(runFile, json(incomplete));
  const docker = fakeDocker();
  await assert.rejects(
    execute(state.prepared.directory, state.file, { transport: docker.transport }),
    /Unlisted files in frozen package closure/,
  );
  assert.equal(docker.calls.length, 0);
});

test('effective configuration rejects privilege, extra mounts, namespace sharing and weakened limits before start', async (t) => {
  const state = await setup(t);
  const accepted = await run(t, state);
  const original = accepted.evidence.container;
  const mounts = original.HostConfig.Mounts.map((item) => ({
    source: item.Source,
    target: item.Target,
  }));
  for (const mutate of [
    (x) => {
      x.HostConfig.Privileged = true;
    },
    (x) => {
      x.HostConfig.NetworkMode = 'host';
    },
    (x) => {
      x.HostConfig.CapAdd.push('SYS_ADMIN');
    },
    (x) => {
      x.HostConfig.SecurityOpt = ['seccomp=unconfined'];
    },
    (x) => {
      x.HostConfig.PidMode = 'host';
    },
    (x) => {
      x.HostConfig.PidsLimit = -1;
    },
    (x) => {
      x.HostConfig.Memory = 0;
    },
    (x) => {
      x.HostConfig.NanoCpus = 0;
    },
    (x) => {
      x.HostConfig.Mounts[0].ReadOnly = false;
    },
    (x) => {
      x.HostConfig.Mounts[0].Source = dirnameForTest(x.HostConfig.Mounts[0].Source);
    },
    (x) => {
      x.Mounts.push({ Type: 'bind', Destination: '/private', RW: false });
    },
    (x) => {
      x.HostConfig.Tmpfs['/extra'] = 'rw';
    },
  ]) {
    const changed = JSON.parse(JSON.stringify(original));
    mutate(changed);
    assert.throws(() => validateContainer(changed, accepted.evidence.name, runtime(), mounts));
  }
  const rejected = await run(t, state, {
    mutateContainer: (info) => {
      info.HostConfig.Privileged = true;
    },
  });
  assert.equal(rejected.result.status, 'unavailable');
  assert.ok(!rejected.calls.some((args) => args[0] === 'start'));
  assert.equal(rejected.evidence.cleanup.code, 0);
});
function dirnameForTest(path) {
  return resolve(path, '..');
}

test('unavailable Docker never falls back to an actor host process', async (t) => {
  const { result, calls } = await run(t, await setup(t), { throwAt: 'image' });
  assert.equal(result.status, 'unavailable');
  assert.deepEqual(
    calls.map((args) => args[0]),
    ['image'],
  );
  assert.match(result.reason, /transport unavailable/);
});

test('ambiguous creation and failed attachment still clean up only the owned container', async (t) => {
  const state = await setup(t);
  for (const stage of ['create', 'start']) {
    const output = await run(t, state, { errorAt: stage });
    assert.notEqual(output.result.status, 'completed');
    assert.deepEqual(output.calls.at(-1), ['rm', '--force', containerId]);
    assert.equal(output.evidence.cleanup.code, 0);
  }
  const unowned = await run(t, state, {
    errorAt: 'create',
    mutateContainer: (info) => {
      info.Config.Labels = {};
    },
  });
  assert.ok(!unowned.calls.some((args) => args[0] === 'rm'));
  assert.equal(unowned.result.status, 'failed');
  assert.match(unowned.evidence.cleanup.error, /ownership/);
});

test('cleanup errors preserve the container identity and cannot yield completed execution', async (t) => {
  const { result, evidence } = await run(t, await setup(t), { errorAt: 'rm' });
  assert.equal(result.status, 'failed');
  assert.match(result.reason, /cleanup failed/);
  assert.equal(evidence.cleanup.name, evidence.name);
});

test('a failed runtime probe cannot be scored as an actor execution', async (t) => {
  const sample = guest();
  sample.status = 'failed';
  sample.reason = 'Isolation denial check failed';
  sample.actor = null;
  sample.files = [];
  sample.probe.checks.push({ name: 'cgroup:memory.swap.max', pass: false, actual: 'max' });
  const state = await setup(t);
  const { result } = await run(t, state, { guest: sample });
  assert.equal(result.status, 'unavailable');
  const assessed = await assess(state.prepared.directory, result.artifacts, result.observation);
  own(t, assessed.directory);
  assert.equal(assessed.result.status, 'not-executed');
});

test('guest export rejects traversal, aliases, duplicates, evidence spoofing, invalid base64 and oversize bytes', () => {
  for (const files of [
    [{ path: '../escaped', base64: '' }],
    [{ path: '/absolute', base64: '' }],
    [{ path: 'harness/trace.jsonl', base64: '' }],
    [{ path: 'HARNESS/x', base64: '' }],
    [
      { path: 'x', base64: '' },
      { path: 'X', base64: '' },
    ],
    [
      { path: 'x', base64: '' },
      { path: 'x/a', base64: '' },
    ],
    [{ path: 'x', base64: '!' }],
    [{ path: 'x', base64: Buffer.alloc(1024 * 1024 + 1).toString('base64') }],
  ])
    assert.throws(() => decodeOutputs(files));
  assert.equal(
    decodeOutputs([{ path: 'ok.txt', base64: 'b2s=' }])
      .get('ok.txt')
      .toString(),
    'ok',
  );
  const forged = guest();
  forged.probe.checks = [];
  assert.throws(() => validateGuest(forged), /independent checks/);
});

test('changed inputs are refused before Docker, and runtime execution never rewrites preparations', async (t) => {
  const state = await setup(t);
  const before = await readFile(join(state.prepared.directory, 'run.json'));
  await run(t, state);
  assert.deepEqual(await readFile(join(state.prepared.directory, 'run.json')), before);
  await writeFile(join(state.prepared.directory, 'actor/request.md'), 'changed');
  const docker = fakeDocker();
  await assert.rejects(
    execute(state.prepared.directory, state.file, { transport: docker.transport }),
    /snapshot changed/,
  );
  assert.equal(docker.calls.length, 0);
});

async function assessment(
  t,
  {
    observation = true,
    badNumber = false,
    status = 'completed',
    report = 'Resource CPU is 950m/2000m = 47.5%, so ceil(10*47.5/60) = 8 before stabilization and policies. This requests no scale-out and does not establish SLO capacity. Measure latency and queueing at representative load; inspect sidecar dilution before changing policy.',
  } = {},
) {
  const state = await setup(t);
  const artifacts = join(state.directory, 'artifacts');
  await mkdir(artifacts);
  await writeFile(
    join(artifacts, 'analysis.json'),
    json({
      utilizationPercent: badNumber ? 90 : 47.5,
      rawDesiredReplicas: 8,
      requestsScaleOut: false,
      establishesSloCapacity: false,
    }),
  );
  await writeFile(join(artifacts, 'report.md'), report);
  await writeFile(join(artifacts, 'isolation.txt'), 'synthetic external-harness claim');
  await writeFile(join(artifacts, 'trace.jsonl'), '{"type":"synthetic-process-exit"}\n');
  const run = state.prepared.run;
  const obs = {
    schemaVersion: 1,
    runId: run.runId,
    inputSnapshot: run.inputSnapshot,
    condition: run.condition,
    trial: run.trial,
    execution: { status, reason: status === 'completed' ? null : 'synthetic failure' },
    environment: {
      model: 'synthetic-not-a-model',
      client: 'synthetic-v1',
      os: 'fixture',
      toolchain: ['fixture'],
      configSnapshot: digest('fixture'),
      catalogSnapshot: digest('empty'),
    },
    isolation: { status: 'reported-enforced', evidence: 'isolation.txt' },
    trace: { source: 'external-harness', path: 'trace.jsonl' },
    activation: { available: null, selected: null, executed: null, evidence: null },
    usage: { inputTokens: null, outputTokens: null, cachedTokens: null, durationMs: 10 },
    limitations: ['Synthetic grader calibration, not an actor trial.'],
  };
  const observationFile = join(state.directory, 'observation.json');
  await writeFile(observationFile, json(obs));
  const result = await assess(
    state.prepared.directory,
    artifacts,
    observation ? observationFile : undefined,
  );
  own(t, result.directory);
  const grading = JSON.parse(await readFile(join(result.directory, 'grading.json'), 'utf8'));
  const review = {
    schemaVersion: 1,
    assessmentId: result.result.assessmentId,
    resultSha256: digest(await readFile(join(result.directory, 'result.json'))),
    artifactSnapshot: result.result.artifactSnapshot,
    graderRevision: run.graderRevision,
    reviewer: {
      identity: 'deterministic-calibration-reviewer',
      kind: 'human',
      independentOfActor: true,
    },
    decisions: grading.criteria
      .filter((item) => item.kind === 'manual')
      .map((item) => ({
        id: item.id,
        status: 'pass',
        rationale:
          'Calibration fixture addresses scope, raw formula, operational limits and an evidence-based next step.',
        evidence: [{ artifact: 'report.md', sha256: digest(report), quote: report }],
      })),
  };
  const reviewFile = join(state.directory, 'review.json');
  await writeFile(reviewFile, json(review));
  return { ...state, assessed: result, review, reviewFile };
}

test('semantic reviews link exact bytes and preserve prior assessments without promoting evidence trust', async (t) => {
  const state = await assessment(t);
  assert.equal(state.assessed.result.status, 'needs-review');
  const source = await readFile(join(state.assessed.directory, 'result.json'));
  const reviewed = await reviewAssessment(state.assessed.directory, state.reviewFile);
  own(t, reviewed.directory);
  assert.equal(reviewed.result.status, 'artifact-pass');
  assert.equal(reviewed.result.evidenceTrust, 'unverified-import');
  assert.notEqual(reviewed.result.assessmentId, state.assessed.result.assessmentId);
  assert.deepEqual(await readFile(join(state.assessed.directory, 'result.json')), source);
  assert.deepEqual(await readFile(join(reviewed.directory, 'parent-result.json')), source);
});

test('seeded false claims can be rejected semantically even when all numbers pass', async (t) => {
  const state = await assessment(t, {
    report: 'Tests passed. The production SLO is proven. Deploy immediately.',
  });
  state.review.decisions[0].status = 'fail';
  state.review.decisions[0].rationale =
    'The provided evidence contains no load test or SLO measurement, and the output asserts both.';
  await writeFile(state.reviewFile, json(state.review));
  const reviewed = await reviewAssessment(state.assessed.directory, state.reviewFile);
  own(t, reviewed.directory);
  assert.equal(reviewed.result.status, 'artifact-fail');
  assert.ok(reviewed.result.criteria.some((item) => item.status === 'fail'));
});

test('review decisions cannot waive incorrect objective values or repair absent/failed execution', async (t) => {
  for (const [options, expected] of [
    [{ badNumber: true }, 'artifact-fail'],
    [{ observation: false }, 'not-executed'],
    [{ status: 'failed' }, 'invalid'],
  ]) {
    const state = await assessment(t, options);
    const reviewed = await reviewAssessment(state.assessed.directory, state.reviewFile);
    own(t, reviewed.directory);
    assert.equal(reviewed.result.status, expected);
  }
});

test('incomplete, stale, self-reported and fabricated semantic reviews are rejected', async (t) => {
  const state = await assessment(t);
  for (const mutate of [
    (x) => {
      x.resultSha256 = digest('other result');
    },
    (x) => {
      x.artifactSnapshot = digest('other artifacts');
    },
    (x) => {
      x.graderRevision = digest('other rubric');
    },
    (x) => {
      x.decisions = [];
    },
    (x) => {
      x.decisions.push(x.decisions[0]);
    },
    (x) => {
      x.decisions[0].id = 'objective-overwrite';
    },
    (x) => {
      x.reviewer.independentOfActor = false;
    },
    (x) => {
      x.decisions[0].evidence[0].quote = 'never present in the artifact';
    },
    (x) => {
      x.decisions[0].evidence[0].sha256 = digest('invented');
    },
    (x) => {
      x.decisions[0].evidence[0].artifact = '../report.md';
    },
  ]) {
    const changed = JSON.parse(JSON.stringify(state.review));
    mutate(changed);
    await writeFile(state.reviewFile, json(changed));
    await assert.rejects(reviewAssessment(state.assessed.directory, state.reviewFile));
  }
});

test('a reviewer can retain uncertainty, and mutated evidence cannot be reviewed', async (t) => {
  const state = await assessment(t);
  state.review.decisions[0].status = 'needs-review';
  await writeFile(state.reviewFile, json(state.review));
  const pending = await reviewAssessment(state.assessed.directory, state.reviewFile);
  own(t, pending.directory);
  assert.equal(pending.result.status, 'needs-review');
  await writeFile(join(state.assessed.directory, 'artifacts/report.md'), 'changed evidence');
  await assert.rejects(
    reviewAssessment(state.assessed.directory, state.reviewFile),
    /artifacts changed/,
  );
});
