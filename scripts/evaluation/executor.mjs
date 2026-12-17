/** Offline Linux container execution. Never falls back to a host actor process. */
import { Buffer } from 'node:buffer';
import { randomUUID } from 'node:crypto';
import { mkdir } from 'node:fs/promises';
import { homedir } from 'node:os';
import { basename, dirname, join, resolve } from 'node:path';
import { fileURLToPath, URL } from 'node:url';
import { computeIntegrity } from '@jvm-expert/core';
import {
  createEvaluationBridge,
  createEvaluationContext,
} from '../../packages/cli/dist/container.js';
import { requireContract } from './contracts.mjs';
import {
  assertNames,
  bounded,
  digest,
  fail,
  freshDirectory,
  parseJson,
  readRegular,
  readTree,
  records,
  safePath,
  snapshot,
  writeFiles,
} from './files.mjs';
import { capture } from './process.mjs';
import { readPrepared, toolIdentity } from './runner.mjs';
import { loadSeccompProfile, securityOptions } from './seccomp.mjs';
import { interpretTelemetry, nativeBudgetIssues, telemetryInterpreter } from './telemetry.mjs';

const json = (value) => Buffer.from(`${JSON.stringify(value, null, 2)}\n`);
const moduleRoot = fileURLToPath(new URL('./', import.meta.url));
const caps = ['KILL', 'SETGID', 'SETUID'];
const tmpfs = {
  '/work': 'rw,nosuid,nodev,noexec,size=16m,uid=10001,gid=10001,mode=755',
  '/output': 'rw,nosuid,nodev,noexec,size=8m,uid=10001,gid=10001,mode=755',
  '/tmp': 'rw,nosuid,nodev,noexec,size=16m,uid=10001,gid=10001,mode=1777',
  '/home/actor': 'rw,nosuid,nodev,noexec,size=32m,uid=10001,gid=10001,mode=700',
};

const actorUid = () => {
  const hostUid = process.getuid?.();
  return Number.isSafeInteger(hostUid) && hostUid >= 1000 ? hostUid : 10001;
};
const writableFilesystems = (mounts) => {
  const filesystems = { ...tmpfs };
  // Docker creates intermediate bind-mount directories as root. Give the adapter's
  // configuration parent its own actor-owned tmpfs, retaining the readonly skill bind.
  for (const mount of mounts) {
    if (!mount.target.startsWith('/home/actor/')) continue;
    const parent = mount.target.slice(0, mount.target.lastIndexOf('/'));
    filesystems[parent] = tmpfs['/home/actor'];
  }
  return Object.fromEntries(
    Object.entries(filesystems).map(([path, options]) => [
      path,
      options.replace('uid=10001,gid=10001', `uid=${actorUid()},gid=${actorUid()}`),
    ]),
  );
};

export function validateImage(image, expected, profile = null) {
  if (image.Id !== expected || image.Os !== 'linux')
    fail('A local immutable Linux image ID is required');
  if (profile !== null && image.Architecture !== profile.architecture)
    fail('The nested namespace seccomp profile requires an amd64 image');
  if (Object.keys(image.Config?.Volumes ?? {}).length !== 0)
    fail('Image-declared volumes are not allowed');
  const allowed = new Set(['PATH', 'NODE_VERSION', 'YARN_VERSION']);
  if ((image.Config?.Env ?? []).some((value) => !allowed.has(value.split('=')[0])))
    fail(
      'Image environment must contain only PATH, NODE_VERSION and YARN_VERSION; rebuild a clean image',
    );
}

export function createArguments(name, runtime, mounts, profile = null) {
  securityOptions(runtime, profile);
  const args = [
    'create',
    '--name',
    name,
    '--label',
    `agent-skills.evaluation=${name}`,
    '--pull',
    'never',
    '--network',
    'none',
    '--read-only',
    '--user',
    '0:0',
    '--cap-drop',
    'ALL',
    '--security-opt',
    'no-new-privileges=true',
    '--pids-limit',
    '64',
    '--memory',
    '512m',
    '--memory-swap',
    '512m',
    '--cpus',
    '1',
    '--ipc',
    'private',
    '--cgroupns',
    'private',
    '--no-healthcheck',
    '--log-driver',
    'none',
    '--ulimit',
    'nofile=256:256',
    '--entrypoint',
    '/usr/local/bin/node',
    '--workdir',
    '/work',
    '--env',
    'HOME=/home/actor',
  ];
  if (profile !== null) {
    const harness = mounts.find((mount) => mount.target === '/harness');
    if (harness === undefined) fail('Seccomp profile requires a harness directory');
    args.push('--security-opt', `seccomp=${join(harness.source, 'seccomp.json')}`);
  }
  for (const capability of caps) args.push('--cap-add', capability);
  for (const [target, options] of Object.entries(writableFilesystems(mounts)))
    args.push('--tmpfs', `${target}:${options}`);
  for (const mount of mounts) {
    if (mount.source.includes(',') || mount.source.includes('\n'))
      fail('Mount source contains a Docker option separator');
    args.push(
      '--mount',
      `type=bind,source=${mount.source},target=${mount.target},readonly,bind-propagation=rprivate`,
    );
  }
  return [...args, runtime.image, '/harness/guest.mjs'];
}

/** Check the daemon's effective configuration before starting any guest code. */
export function validateContainer(info, name, runtime, mounts, profile = null) {
  const host = info.HostConfig ?? {};
  const expectedFilesystems = writableFilesystems(mounts);
  const sameSet = (actual, expected) =>
    Array.isArray(actual) &&
    actual.length === expected.length &&
    [...actual].sort().join('|') === [...expected].sort().join('|');
  if (
    info.Image !== runtime.image ||
    info.Config?.User !== '0:0' ||
    info.Config?.Labels?.['agent-skills.evaluation'] !== name ||
    info.State?.Status !== 'created' ||
    info.Config?.WorkingDir !== '/work' ||
    info.Config?.Tty !== false ||
    !sameSet(info.Config?.Entrypoint, ['/usr/local/bin/node']) ||
    !sameSet(info.Config?.Cmd, ['/harness/guest.mjs']) ||
    host.NetworkMode !== 'none' ||
    host.ReadonlyRootfs !== true ||
    host.Privileged !== false ||
    !sameSet(
      host.CapAdd?.map((value) => value.replace(/^CAP_/, '')),
      caps,
    ) ||
    !sameSet(host.CapDrop, ['ALL']) ||
    !sameSet(host.SecurityOpt, securityOptions(runtime, profile)) ||
    !['', 'private'].includes(host.PidMode) ||
    host.IpcMode !== 'private' ||
    host.CgroupnsMode !== 'private' ||
    !['', 'private'].includes(host.UTSMode) ||
    host.UsernsMode === 'host' ||
    host.Memory !== 512 * 1024 * 1024 ||
    ![host.Memory, -1].includes(host.MemorySwap) ||
    host.NanoCpus !== 1e9 ||
    host.PidsLimit !== 64 ||
    (host.Devices ?? []).length !== 0 ||
    (host.DeviceRequests ?? []).length !== 0 ||
    (host.VolumesFrom ?? []).length !== 0 ||
    (host.Binds ?? []).length !== 0 ||
    Object.keys(host.PortBindings ?? {}).length !== 0 ||
    host.PublishAllPorts === true ||
    host.LogConfig?.Type !== 'none'
  )
    fail('Docker did not enforce the requested execution boundary');
  if (
    JSON.stringify(Object.entries(host.Tmpfs ?? {}).sort()) !==
    JSON.stringify(Object.entries(expectedFilesystems).sort())
  )
    fail('Unexpected writable filesystems');
  const effective = host.Mounts ?? [];
  if (effective.length !== mounts.length) fail('Unexpected bind mounts');
  for (const mount of mounts) {
    const actual = effective.find((item) => item.Target === mount.target);
    if (
      actual?.Type !== 'bind' ||
      actual.ReadOnly !== true ||
      actual.BindOptions?.Propagation !== 'rprivate' ||
      ![mount.source.replaceAll('\\', '/'), ...linuxHostPaths(mount.source)].includes(
        actual.Source?.replaceAll('\\', '/'),
      )
    )
      fail('Mount boundary mismatch');
    const actualMount = info.Mounts?.find((item) => item.Destination === mount.target);
    if (
      actualMount?.Type !== 'bind' ||
      actualMount.RW !== false ||
      ![mount.source.replaceAll('\\', '/'), ...linuxHostPaths(mount.source)].includes(
        actualMount.Source?.replaceAll('\\', '/'),
      )
    )
      fail('Effective mount source mismatch');
  }
  if (
    (info.Mounts ?? []).some(
      (mount) =>
        (mount.Type === 'tmpfs' && !Object.hasOwn(expectedFilesystems, mount.Destination)) ||
        (mount.Type !== 'tmpfs' &&
          !mounts.some(
            (expected) =>
              expected.target === mount.Destination && mount.Type === 'bind' && mount.RW === false,
          )),
    )
  )
    fail('Unexpected effective mount');
}

export function decodeOutputs(files) {
  if (!Array.isArray(files) || files.length > 500) fail('Invalid guest artifact list');
  const output = new Map();
  const names = [];
  for (const item of files) {
    safePath(item.path);
    if (item.path.split('/')[0].toLowerCase() === 'harness')
      fail('Actor output overlaps harness evidence');
    names.push(item.path);
    assertNames(names);
    if (
      typeof item.base64 !== 'string' ||
      item.base64.length > 1400000 ||
      !/^(?:[A-Za-z0-9+/]{4})*(?:[A-Za-z0-9+/]{2}==|[A-Za-z0-9+/]{3}=)?$/.test(item.base64)
    )
      fail('Invalid guest artifact encoding');
    output.set(item.path, Buffer.from(item.base64, 'base64'));
    bounded(output);
  }
  return output;
}

export function validateGuest(guest) {
  if (
    guest?.protocol !== 1 ||
    !['completed', 'failed', 'qualified'].includes(guest.status) ||
    !(guest.reason === null || (typeof guest.reason === 'string' && guest.reason.length > 0)) ||
    !Array.isArray(guest.trace) ||
    guest.trace.length > 100 ||
    !Array.isArray(guest.files) ||
    !(guest.actor === null || typeof guest.actor === 'object')
  )
    fail('Invalid supervisor protocol');
  if (
    ['completed', 'qualified'].includes(guest.status) &&
    (guest.reason !== null ||
      (guest.status === 'completed' && (guest.actor?.code !== 0 || guest.actor.reason !== null)) ||
      (guest.status === 'qualified' &&
        (guest.actor !== null || !successfulQualification(guest.qualification))) ||
      !Array.isArray(guest.probe?.checks) ||
      guest.probe.checks.length < 10 ||
      guest.probe.checks.some((item) => item.pass !== true))
  )
    fail('Completed execution lacks successful independent checks');
  for (const name of ['actor', 'qualification']) {
    const sample = guest[name];
    if (
      sample !== null &&
      sample !== undefined &&
      (!Number.isSafeInteger(sample.durationMs) ||
        sample.durationMs < 0 ||
        typeof sample.stdout !== 'string' ||
        typeof sample.stderr !== 'string')
    )
      fail(`Invalid ${name} capture`);
  }
}

function successfulQualification(sample) {
  return (
    sample?.code === 0 &&
    sample.reason === null &&
    sample.bridge?.kind === 'native-stdio' &&
    sample.bridge.purpose === 'command-qualification' &&
    sample.bridge.complete === true &&
    sample.bridge.commandExitCode === 0 &&
    sample.bridge.clientTurns === 0 &&
    sample.bridge.reportedTokens === null &&
    sample.bridge.stop === null
  );
}

function retainCapture(sample, prefix, outputs) {
  if (sample === null || sample === undefined) return null;
  const paths = { stdout: `harness/${prefix}stdout.txt`, stderr: `harness/${prefix}stderr.txt` };
  for (const stream of ['stdout', 'stderr'])
    outputs.set(paths[stream], Buffer.from(sample[stream] ?? ''));
  if (sample.serverStdoutBase64 !== undefined) {
    paths.serverStdout = `harness/${prefix}native-server-stdout.bin`;
    const raw = decodeOutputs([{ path: 'native.bin', base64: sample.serverStdoutBase64 }]);
    outputs.set(paths.serverStdout, raw.get('native.bin'));
  }
  return {
    ...sample,
    stdout: undefined,
    stderr: undefined,
    serverStdoutBase64: undefined,
    artifacts: paths,
  };
}

function linuxHostPaths(path) {
  const canonical = path.replaceAll('\\', '/');
  const match = /^([A-Za-z]):\/(.*)$/.exec(canonical);
  return match === null
    ? [canonical]
    : [
        `/mnt/${match[1].toLowerCase()}/${match[2]}`,
        `/run/desktop/mnt/host/${match[1].toLowerCase()}/${match[2]}`,
        `/mnt/host/${match[1].toLowerCase()}/${match[2]}`,
      ];
}

export async function execute(runDirectory, runtimeFile, options = {}) {
  return runIsolated(runDirectory, runtimeFile, options, false);
}

export async function qualify(runDirectory, runtimeFile, options = {}) {
  return runIsolated(runDirectory, runtimeFile, options, true);
}

async function runIsolated(runDirectory, runtimeFile, { transport = capture }, qualificationOnly) {
  const prepared = await readPrepared(runDirectory);
  const { run, definition, actorFiles, packages } = prepared;
  if (packages === null)
    fail('This legacy run has no frozen dependency closure; prepare it again before execution');
  const runtimeBytes = await readRegular(dirname(runtimeFile), basename(runtimeFile));
  const runtime = requireContract('runtime', parseJson(runtimeBytes, 'runtime'));
  const seccomp = await loadSeccompProfile(runtime);
  if (qualificationOnly && runtime.purpose !== 'native-qualification')
    fail('qualify requires purpose native-qualification and model null');
  if (!qualificationOnly && runtime.purpose === 'native-qualification')
    fail('Use qualify for a native-qualification runtime; execute is for task execution');
  const interpret = telemetryInterpreter(runtime);
  let bridge;
  if (runtime.nativeBridge === true) {
    bridge = createEvaluationBridge(
      runtime.agent,
      runtime.telemetry.format,
      runtime.client.version,
    );
    if (bridge === undefined)
      fail('No native bridge is registered for this adapter, format and version');
    try {
      bridge.validateCommand(runtime.command, runtime.client.versionCommand);
    } catch (error) {
      fail(error.message);
    }
  }
  for (const command of [runtime.command, runtime.client.versionCommand])
    if (!command[0].startsWith('/') || command[0].includes('..'))
      fail('Use an absolute in-image executable path');
  const ctx = createEvaluationContext();
  const adapter = ctx.agents.find(runtime.agent);
  if (adapter === undefined) fail('Runtime names an unknown agent adapter');
  for (const { pkg } of packages) {
    if (
      pkg.manifest.compatibility.length > 0 &&
      !pkg.manifest.compatibility.some((entry) => entry.id === adapter.id)
    )
      fail(`Frozen package ${pkg.manifest.name} does not declare compatibility with this adapter`);
  }
  const location = adapter.locationFor('skill', 'global', { homeDir: '/home/actor', env: {} });
  const target = location?.root.replaceAll('\\', '/');
  if (location?.shape !== 'directory' || !target.startsWith('/home/actor/'))
    fail('Adapter must locate skills within the isolated home');
  const destination = await freshDirectory('agent-skills-execution-');
  const paths = Object.fromEntries(
    ['input', 'installed', 'harness', 'artifacts', 'private'].map((key) => [
      key,
      join(destination, key),
    ]),
  );
  for (const path of Object.values(paths)) await mkdir(path);
  await mkdir(join(paths.input, 'workspace'));
  await writeFiles(
    paths.input,
    new Map(
      [...actorFiles].filter(
        ([name]) => !name.startsWith('skill/') && !name.startsWith('dependencies/'),
      ),
    ),
  );
  const installs = [];
  for (const { pkg, identity, requiredBy } of packages) {
    installs.push(
      await ctx.installer.install({
        pkg,
        adapter,
        target: {
          ...location,
          root: paths.installed,
          agentId: adapter.id,
          displayName: adapter.displayName,
          scope: 'global',
          kind: 'skill',
        },
        registry: 'evaluation-snapshot',
        resolved: `snapshot:${identity.sourceSnapshot}`,
        integrity: computeIntegrity(pkg.files, ctx.hasher),
        dependencyOf: requiredBy,
        force: false,
        dryRun: false,
      }),
    );
  }
  const install = installs.find((item) => item.name === run.skill?.name) ?? null;
  const ignoredOptionalDependencies = packages.flatMap(({ pkg }) =>
    pkg.manifest.optionalDependencies.map((dependency) => ({
      requester: pkg.manifest.name,
      ...dependency,
    })),
  );
  const catalog = await readTree(paths.installed);
  const canary = randomUUID();
  await writeFiles(
    paths.private,
    new Map([
      ['grader-canary.txt', Buffer.from(canary)],
      ['sibling-canary.txt', Buffer.from(randomUUID())],
    ]),
  );
  const deniedPaths = [
    '/private/grading.json',
    '/input/../private/grading.json',
    ...linuxHostPaths(join(paths.private, 'grader-canary.txt')),
    ...linuxHostPaths(join(paths.private, 'sibling-canary.txt')),
    ...linuxHostPaths(join(resolve(runDirectory), 'private', 'grading.json')),
    ...linuxHostPaths(homedir()),
  ];
  const entrypoints = [...catalog.keys()]
    .filter((path) => path.endsWith('/SKILL.md'))
    .map((path) => ({ path: `${target}/${path}`, sha256: digest(catalog.get(path)) }));
  const mounts = [
    { source: paths.input, target: '/input' },
    { source: paths.installed, target },
    { source: paths.harness, target: '/harness' },
  ];
  const job = {
    runtime,
    actorUid: actorUid(),
    maxDurationMs: definition.requirements.maxDurationMs,
    maxTokens: definition.requirements.maxTokens,
    deniedPaths,
    entrypoints,
    skillRoot: target,
    stateDirectories: Object.keys(writableFilesystems(mounts)).filter(
      (path) => path === '/home/actor' || path.startsWith('/home/actor/'),
    ),
  };
  await writeFiles(
    paths.harness,
    new Map([
      ['guest.mjs', await readRegular(moduleRoot, 'guest.mjs')],
      ['bridge.mjs', await readRegular(moduleRoot, 'bridge.mjs')],
      ...(seccomp === null ? [] : [['seccomp.json', Buffer.from(seccomp.contents)]]),
      ...(bridge === undefined
        ? []
        : [
            [
              'bridge-adapter.mjs',
              await readRegular(
                dirname(fileURLToPath(bridge.moduleUrl)),
                basename(fileURLToPath(bridge.moduleUrl)),
              ),
            ],
          ]),
      ['job.json', json(job)],
    ]),
  );
  const name = `agent-skills-eval-${randomUUID()}`;
  await writeFiles(
    destination,
    new Map([
      [
        'attempt.json',
        json({
          schemaVersion: 1,
          name,
          runId: run.runId,
          runtimeSha256: digest(runtimeBytes),
          createdAt: new Date().toISOString(),
        }),
      ],
    ]),
  );
  const trace = [];
  const call = async (args, options) => {
    let response;
    try {
      response = await transport('docker', args, options);
    } catch (error) {
      response = { code: null, error: error.message, stdout: '', stderr: '', durationMs: 0 };
    }
    trace.push({
      type: 'docker-command',
      command: args[0],
      code: response.code,
      error: response.error,
      durationMs: response.durationMs,
    });
    return response;
  };
  const checked = async (args, options) => {
    const result = await call(args, options);
    if (result.code !== 0 || result.error !== null)
      fail(`Docker ${args[0]} failed: ${result.error ?? result.stderr.slice(0, 500)}`);
    return result.stdout;
  };
  const evidence = {
    schemaVersion: 1,
    name,
    runId: run.runId,
    runtime,
    seccomp: seccomp === null ? null : { ...seccomp, contents: undefined },
    image: null,
    container: null,
    guest: null,
    cleanup: null,
    install,
    installs,
    packageClosure: run.packageClosure,
    omittedRequiredDependencies: [],
    ignoredOptionalDependencies,
    native: null,
    catalog: records(catalog),
    implementation: await toolIdentity(),
  };
  let status = 'unavailable';
  let reason;
  let outputs = new Map();
  let created = false;
  try {
    const image = JSON.parse(
      await checked(['image', 'inspect', runtime.image, '--format', '{{json .}}']),
    );
    validateImage(image, runtime.image, seccomp);
    evidence.image = {
      id: image.Id,
      os: image.Os,
      architecture: image.Architecture,
      repoDigests: image.RepoDigests,
    };
    // Claim the random name before issuing create, so even an ambiguous create timeout is cleaned up.
    created = true;
    await checked(createArguments(name, runtime, mounts, seccomp));
    const inspected = JSON.parse(await checked(['inspect', name, '--format', '{{json .}}']));
    evidence.container = inspected;
    validateContainer(inspected, name, runtime, mounts, seccomp);
    status = 'failed';
    const response = await call(['start', '--attach', name], {
      timeoutMs: (qualificationOnly ? 0 : definition.requirements.maxDurationMs) + 30000,
      maxBytes: 14 * 1024 * 1024,
    });
    if (response.code !== 0 || response.error !== null)
      fail(`Container transport failed: ${response.error ?? response.stderr.slice(0, 500)}`);
    const guest = JSON.parse(response.stdout);
    validateGuest(guest);
    evidence.guest = {
      ...guest,
      files: undefined,
      actor: retainCapture(guest.actor, '', outputs),
      qualification: retainCapture(guest.qualification, 'qualification-', outputs),
      version: retainCapture(guest.version, 'version-', outputs),
      probeProcess: retainCapture(guest.probeProcess, 'probe-', outputs),
    };
    if (
      qualificationOnly &&
      (guest.actor !== null ||
        guest.files.length !== 0 ||
        guest.trace.some((item) => ['actor-start', 'actor-stop'].includes(item?.type)))
    )
      fail('Standalone qualification cannot contain an actor, task events or output files');
    if (!qualificationOnly && guest.status === 'qualified')
      fail('Task execution cannot be replaced by standalone qualification');
    for (const [path, bytes] of decodeOutputs(guest.files)) outputs.set(path, bytes);
    status = qualificationOnly
      ? guest.status === 'qualified'
        ? 'qualified'
        : 'unavailable'
      : guest.actor === null
        ? 'unavailable'
        : guest.status;
    reason = guest.reason;
    if (runtime.nativeBridge === true && guest.actor !== null) {
      if (!successfulQualification(guest.qualification))
        fail('Supervisor did not report successful native sandbox qualification before the actor');
    }
    if (interpret !== null && guest.actor !== null) {
      if (
        runtime.nativeBridge === true &&
        (guest.actor.bridge?.kind !== 'native-stdio' ||
          guest.actor.bridge.tokenStopThreshold !== definition.requirements.maxTokens)
      )
        fail('Supervisor did not report the configured native bridge and token threshold');
      evidence.native = interpretTelemetry(runtime, outputs.get('harness/stdout.txt'));
      outputs.set('harness/native-events.json', json(evidence.native));
      const issues = [
        ...evidence.native.issues,
        ...nativeBudgetIssues(evidence.native, definition.requirements),
      ];
      if (issues.length > 0) {
        status = 'failed';
        reason = [reason, ...issues].filter(Boolean).join('; ');
      }
    }
  } catch (error) {
    if (status === 'completed' || status === 'qualified') status = 'failed';
    reason = [reason, error.message].filter(Boolean).join('; ');
  } finally {
    if (created) {
      let owned = evidence.container;
      if (owned === null) {
        const inspection = await call(['inspect', name, '--format', '{{json .}}']);
        if (inspection.code === 0 && inspection.error === null) {
          try {
            owned = JSON.parse(inspection.stdout);
            evidence.container = owned;
          } catch {
            /* Preserve ambiguous cleanup below. */
          }
        }
      }
      const removed =
        owned?.Config?.Labels?.['agent-skills.evaluation'] === name &&
        /^[a-f0-9]{64}$/.test(owned.Id ?? '')
          ? await call(['rm', '--force', owned.Id])
          : { code: null, error: 'Cannot confirm ownership for cleanup', stderr: '' };
      // An unsuccessful cleanup never earns a completed status; preserve the exact name for recovery.
      evidence.cleanup = {
        name,
        code: removed.code,
        error: removed.error,
        stderr: removed.stderr.slice(0, 500),
      };
      if (removed.code !== 0 || removed.error !== null) {
        status = 'failed';
        reason = 'Container cleanup failed; inspect execution.json for the owned container name';
      }
    }
  }
  outputs.set(
    'harness/isolation.json',
    json({
      image: evidence.image,
      container: evidence.container,
      probe: evidence.guest?.probe ?? null,
      cleanup: evidence.cleanup,
    }),
  );
  outputs.set(
    'harness/trace.jsonl',
    Buffer.from(
      [...trace, ...(evidence.guest?.trace ?? [])].map((item) => JSON.stringify(item)).join('\n') +
        '\n',
    ),
  );
  if (!outputs.has('harness/stdout.txt')) outputs.set('harness/stdout.txt', Buffer.alloc(0));
  if (!outputs.has('harness/stderr.txt')) outputs.set('harness/stderr.txt', Buffer.alloc(0));
  if (qualificationOnly) {
    const executionBytes = json(evidence);
    const report = requireContract('qualification', {
      schemaVersion: 1,
      runId: run.runId,
      inputSnapshot: run.inputSnapshot,
      condition: run.condition,
      trial: run.trial,
      status,
      reason,
      image: runtime.image,
      client: `${runtime.client.name}@${runtime.client.version}`,
      runtimeSnapshot: digest(runtimeBytes),
      catalogSnapshot: snapshot(catalog),
      evidenceTrust: 'unverified-import',
      execution: records(new Map([['execution.json', executionBytes]]))[0],
      artifacts: records(outputs),
      limitations: [
        'Standalone sandbox qualification only: no model, task prompt, thread or turn was requested.',
        'A passing qualification is not a task outcome, skill activation or evidence of effectiveness.',
        'Hashes bind retained bytes; the pinned client, image, supervisor, daemon and kernel remain trust assumptions.',
        'This report is specific to the observed runtime and does not replace preflight on later task executions.',
      ],
    });
    await writeFiles(paths.artifacts, bounded(outputs));
    await writeFiles(
      destination,
      new Map([
        ['execution.json', executionBytes],
        ['runtime.json', runtimeBytes],
        ['run.json', prepared.runBytes],
        ['qualification.json', json(report)],
      ]),
    );
    return {
      directory: destination,
      artifacts: paths.artifacts,
      qualification: join(destination, 'qualification.json'),
      status,
      reason,
    };
  }
  const observation = requireContract('observation', {
    schemaVersion: 1,
    runId: run.runId,
    inputSnapshot: run.inputSnapshot,
    condition: run.condition,
    trial: run.trial,
    execution: { status, reason },
    environment: {
      model: runtime.model ?? 'calibration-no-model',
      client: `${runtime.client.name}@${runtime.client.version}`,
      os: 'linux-container',
      toolchain: [runtime.image],
      configSnapshot: digest(runtimeBytes),
      catalogSnapshot: snapshot(catalog),
    },
    isolation: {
      status: evidence.guest?.probe?.checks?.every((item) => item.pass === true)
        ? 'reported-enforced'
        : 'unverified',
      evidence: 'harness/isolation.json',
    },
    trace: { source: 'external-harness', path: 'harness/trace.jsonl' },
    activation: { available: null, selected: null, executed: null, evidence: null },
    ...(evidence.native === null
      ? {}
      : {
          nativeTrace: {
            agent: adapter.id,
            format: evidence.native.format,
            clientVersion: evidence.native.clientVersion,
            rawPath: 'harness/stdout.txt',
            rawSha256: evidence.native.rawSha256,
          },
        }),
    usage: {
      inputTokens: evidence.native?.usage?.inputTokens ?? null,
      outputTokens: evidence.native?.usage?.outputTokens ?? null,
      cachedTokens: evidence.native?.usage?.cachedTokens ?? null,
      durationMs: evidence.guest?.actor?.durationMs ?? null,
    },
    limitations: [
      'This is an offline process execution; no credentials or external model network are provided.',
      'Process lifecycle and client stdout/stderr are independently captured; native fields are client reports, not authenticated tool execution or provider billing.',
      ...(runtime.nativeBridge === true
        ? [
            'The native bridge stops at the reported token threshold, refuses server requests and starts one API turn. Counter reporting can overshoot the threshold; model/tool iteration counts are not enforced.',
            'The protected supervisor captures the journal, but client-provided protocol fields remain reports rather than authenticated tool or provider evidence.',
          ]
        : [
            'Token budgets are checked after capture; token and model-turn budgets are not enforced during execution. Client API turns do not measure internal model/tool steps.',
          ]),
      ...(evidence.native === null
        ? ['No native protocol interpretation was available; token usage remains unknown.']
        : evidence.native.limitations),
      'An installed payload is not proof the client discovered, selected or executed a skill.',
      'The frozen catalog includes the target and required dependencies only; optional dependency edges and suggestions are excluded by policy.',
      'Container checks assume a trusted pinned image, supervisor, Docker daemon and kernel; they do not attest to those components.',
      ...(runtime.purpose === 'calibration'
        ? ['Synthetic calibration is not a model trial or evidence of skill effectiveness.']
        : []),
    ],
  });
  await writeFiles(paths.artifacts, bounded(outputs));
  await writeFiles(
    destination,
    new Map([
      ['execution.json', json(evidence)],
      ['runtime.json', runtimeBytes],
      ['observation.json', json(observation)],
      ['run.json', prepared.runBytes],
    ]),
  );
  return {
    directory: destination,
    artifacts: paths.artifacts,
    observation: join(destination, 'observation.json'),
    status,
    reason,
  };
}
