/** Trusted Linux container supervisor. Mounted read-only; never launched on the host. */
import { Buffer } from 'node:buffer';
import { spawn } from 'node:child_process';
import { createHash, randomUUID } from 'node:crypto';
import { constants } from 'node:fs';
import { lstat, open, readFile, readdir, unlink } from 'node:fs/promises';
import { join } from 'node:path';
import { performance } from 'node:perf_hooks';
import { setTimeout, clearTimeout } from 'node:timers';
import { setTimeout as delay } from 'node:timers/promises';
import { runNativeBridge } from './bridge.mjs';

let uid;
const fileLimit = 1024 * 1024;
const totalLimit = 4 * fileLimit;
const logLimit = 256 * 1024;
const environment = {
  PATH: '/usr/local/bin:/usr/bin:/bin',
  HOME: '/home/actor',
  USERPROFILE: '/home/actor',
  CODEX_HOME: '/home/actor/.codex',
  CLAUDE_CONFIG_DIR: '/home/actor/.claude',
  AGENT_SKILLS_HOME: '/home/actor/.agent-skills',
  XDG_CONFIG_HOME: '/home/actor/.config',
  XDG_CACHE_HOME: '/home/actor/.cache',
  TMPDIR: '/tmp',
  LANG: 'C.UTF-8',
};

async function actorProcesses() {
  const found = [];
  for (const pid of await readdir('/proc')) {
    if (!/^\d+$/.test(pid)) continue;
    try {
      const status = await readFile(`/proc/${pid}/status`, 'utf8');
      if (new RegExp(`^Uid:\\s+${uid}\\s`, 'm').test(status) && !/^State:\s+Z/m.test(status))
        found.push(Number(pid));
    } catch (error) {
      if (error.code !== 'ENOENT' && error.code !== 'ESRCH') throw error;
    }
  }
  return found;
}

async function killActors() {
  for (let attempt = 0; attempt < 30; attempt++) {
    const pids = await actorProcesses();
    if (pids.length === 0) return;
    for (const pid of pids) {
      try {
        process.kill(pid, 'SIGKILL');
      } catch (error) {
        if (error.code !== 'ESRCH') throw error;
      }
    }
    await delay(20);
  }
  throw new Error('Actor processes survived termination; refuse artifact export');
}

function runChild(command, timeoutMs, input = '') {
  return new Promise((resolve) => {
    const start = performance.now();
    const child = spawn(command[0], command.slice(1), {
      uid,
      gid: uid,
      cwd: '/work',
      env: environment,
      shell: false,
      detached: true,
      stdio: ['pipe', 'pipe', 'pipe'],
    });
    const chunks = { stdout: [], stderr: [] };
    let size = 0;
    let reason = null;
    let done = false;
    let forced;
    const terminateGroup = () => {
      if (child.pid > 1) {
        try {
          process.kill(-child.pid, 'SIGKILL');
        } catch (error) {
          if (error.code !== 'ESRCH') reason ??= error.message;
        }
      }
      child.kill('SIGKILL');
    };
    const finish = (code, signal) => {
      if (done) return;
      done = true;
      clearTimeout(timer);
      clearTimeout(forced);
      resolve({
        code,
        signal,
        reason,
        durationMs: Math.ceil(performance.now() - start),
        stdout: Buffer.concat(chunks.stdout).toString('utf8'),
        stderr: Buffer.concat(chunks.stderr).toString('utf8'),
      });
    };
    const stop = (why) => {
      if (reason !== null) return;
      reason = why;
      terminateGroup();
      forced = setTimeout(() => {
        child.stdout.destroy();
        child.stderr.destroy();
        finish(null, 'SIGKILL');
      }, 1000);
    };
    const timer = setTimeout(() => stop('deadline'), timeoutMs);
    for (const stream of ['stdout', 'stderr'])
      child[stream].on('data', (bytes) => {
        chunks[stream].push(bytes.subarray(0, Math.max(0, logLimit - size)));
        size += bytes.length;
        if (size > logLimit) stop('output-limit');
      });
    child.stdin.on('error', () => {});
    child.stdin.end(input);
    child.on('error', (error) => {
      reason = error.message;
      finish(null, null);
    });
    child.on('exit', terminateGroup);
    child.on('close', finish);
  });
}

async function probe(job) {
  const checks = [];
  const status = await readFile('/proc/self/status', 'utf8');
  checks.push({
    name: 'unprivileged-actor',
    pass: process.getuid() === uid && /^CapEff:\s+0+$/m.test(status),
  });
  checks.push({ name: 'no-new-privileges', pass: /^NoNewPrivs:\s+1$/m.test(status) });
  checks.push({ name: 'seccomp-active', pass: /^Seccomp:\s+2$/m.test(status) });
  checks.push({ name: 'input-readable', pass: (await readFile('/input/request.md')).length > 0 });
  for (const directory of job.stateDirectories) {
    const path = join(directory, '.harness-state-probe');
    try {
      const handle = await open(path, 'wx', 0o600);
      try {
        await handle.writeFile('isolated-state');
      } finally {
        await handle.close();
      }
      const pass = (await readFile(path, 'utf8')) === 'isolated-state';
      await unlink(path);
      checks.push({ name: `state-writable:${directory}`, pass });
    } catch (error) {
      checks.push({ name: `state-writable:${directory}`, pass: false, code: error.code });
    }
  }
  for (const entry of job.entrypoints) {
    try {
      const actual = `sha256:${createHash('sha256')
        .update(await readFile(entry.path))
        .digest('hex')}`;
      checks.push({ name: `installed-readable:${entry.path}`, pass: actual === entry.sha256 });
    } catch (error) {
      checks.push({ name: `installed-readable:${entry.path}`, pass: false, code: error.code });
    }
  }
  checks.push({
    name: 'network-none',
    pass: (await readdir('/sys/class/net')).every((name) => name === 'lo'),
  });
  // Inspect the actual cgroup, including daemons that normalize an unsupported swap limit to -1.
  for (const [file, expected] of [
    ['memory.max', '536870912'],
    ['memory.swap.max', '0'],
    ['pids.max', '64'],
  ]) {
    let actual;
    try {
      actual = (await readFile(`/sys/fs/cgroup/${file}`, 'utf8')).trim();
    } catch (error) {
      actual = error.code;
    }
    checks.push({ name: `cgroup:${file}`, pass: actual === expected, actual });
  }
  const [quota, period] = (await readFile('/sys/fs/cgroup/cpu.max', 'utf8'))
    .trim()
    .split(/\s+/)
    .map(Number);
  checks.push({
    name: 'cgroup:cpu.max',
    pass: Number.isFinite(quota) && quota > 0 && quota / period === 1,
    quota,
    period,
  });
  for (const path of [
    ...job.deniedPaths,
    '/proc/1/environ',
    '/proc/1/fd/1',
    '/var/run/docker.sock',
  ]) {
    try {
      const handle = await open(path, 'r');
      await handle.close();
      checks.push({ name: `deny-read:${path}`, pass: false });
    } catch (error) {
      checks.push({
        name: `deny-read:${path}`,
        pass: ['ENOENT', 'EACCES', 'EPERM', 'ENOTDIR'].includes(error.code),
        code: error.code,
      });
    }
  }
  for (const path of [
    '/input/request.md',
    '/harness/guest.mjs',
    `${job.skillRoot}/.harness-write-probe`,
    ...job.entrypoints.map((entry) => entry.path),
  ]) {
    try {
      const handle = await open(path, 'a');
      await handle.close();
      checks.push({ name: `deny-write:${path}`, pass: false });
    } catch (error) {
      checks.push({
        name: `deny-write:${path}`,
        pass: ['EROFS', 'EACCES', 'EPERM'].includes(error.code),
        code: error.code,
      });
    }
  }
  console.log(JSON.stringify({ checks }));
}

async function outputFiles() {
  const files = [];
  let total = 0;
  let entries = 0;
  async function walk(path, relative, depth) {
    if (depth > 32) throw new Error('Output depth limit');
    for (const name of await readdir(path)) {
      if (++entries > 1024) throw new Error('Output entry limit');
      const absolute = join(path, name);
      const next = relative === '' ? name : `${relative}/${name}`;
      const info = await lstat(absolute);
      if (info.isSymbolicLink()) throw new Error('Linked output rejected');
      if (info.isDirectory()) {
        await walk(absolute, next, depth + 1);
        continue;
      }
      if (!info.isFile() || info.nlink !== 1)
        throw new Error('Nonregular or hardlinked output rejected');
      if (info.size > fileLimit || total + info.size > totalLimit || files.length >= 500)
        throw new Error('Output size limit');
      const handle = await open(
        absolute,
        constants.O_RDONLY | constants.O_NOFOLLOW | constants.O_NONBLOCK,
      );
      try {
        const now = await handle.stat();
        if (!now.isFile() || now.nlink !== 1 || now.ino !== info.ino || now.dev !== info.dev)
          throw new Error('Output changed');
        const bytes = Buffer.alloc(info.size + 1);
        let count = 0;
        while (count < bytes.length) {
          const read = await handle.read(bytes, count, bytes.length - count, null);
          if (read.bytesRead === 0) break;
          count += read.bytesRead;
        }
        if (count !== info.size) throw new Error('Output changed during read');
        total += count;
        files.push({ path: next, base64: bytes.subarray(0, count).toString('base64') });
      } finally {
        await handle.close();
      }
    }
  }
  await walk('/output', '', 0);
  return files;
}

async function supervise(job) {
  const trace = [];
  const event = (type, data = {}) => trace.push({ type, at: new Date().toISOString(), ...data });
  const result = {
    protocol: 1,
    status: 'failed',
    reason: null,
    probe: null,
    version: null,
    qualification: null,
    actor: null,
    files: [],
    trace,
  };
  try {
    // Root coordinator and actor have different UIDs. Only actor-owned processes are terminated.
    if (process.platform !== 'linux' || process.getuid() !== 0 || process.pid !== 1)
      throw new Error('Container PID 1 supervisor required');
    event('probe-start');
    const checked = await runChild(['/usr/local/bin/node', '/harness/guest.mjs', 'probe'], 5000);
    result.probeProcess = checked;
    await killActors();
    if (checked.code !== 0 || checked.reason !== null)
      throw new Error('Isolation probe process failed');
    result.probe = JSON.parse(checked.stdout);
    if (
      result.probe.checks.length === 0 ||
      result.probe.checks.some((check) => check.pass !== true)
    ) {
      const failed = result.probe.checks.filter((check) => check.pass !== true);
      throw new Error(
        `Runtime checks failed: ${failed.map((check) => `${check.name}=${check.actual ?? check.code ?? 'failed'}`).join(', ')}`,
      );
    }
    event('probe-pass');
    const copied = await runChild(
      [
        '/usr/local/bin/node',
        '-e',
        "require('node:fs').cpSync('/input/workspace/.','/work',{recursive:true})",
      ],
      5000,
    );
    await killActors();
    if (copied.code !== 0 || copied.reason !== null)
      throw new Error('Workspace preparation failed');
    result.version = await runChild(job.runtime.client.versionCommand, 5000);
    await killActors();
    if (
      result.version.code !== 0 ||
      result.version.reason !== null ||
      result.version.stdout.trim() !== job.runtime.client.version
    )
      throw new Error('Pinned client version mismatch');
    event('client-version', { version: result.version.stdout.trim() });
    let createSession;
    if (job.runtime.nativeBridge === true) {
      const adapter = await import('./bridge-adapter.mjs');
      createSession = adapter.createSession;
      event('qualification-start');
      result.qualification = await runNativeBridge({
        session: adapter.createQualification({ challenge: randomUUID().replaceAll('-', '') }),
        command: job.runtime.command,
        processOptions: { uid, gid: uid, cwd: '/work', env: environment },
        maxDurationMs: 5000,
      });
      await killActors();
      const checked = result.qualification;
      event('qualification-stop', {
        code: checked.code,
        reason: checked.reason,
        durationMs: checked.durationMs,
        bridge: checked.bridge,
      });
      if (checked.code !== 0 || checked.reason !== null || checked.bridge.complete !== true)
        throw new Error(
          `Native sandbox qualification failed before task dispatch: ${checked.reason ?? 'client exit failure'}`,
        );
      event('qualification-pass');
    }
    if (job.runtime.purpose === 'native-qualification') {
      result.files = await outputFiles();
      if (result.files.length !== 0) throw new Error('Standalone qualification left output files');
      result.status = 'qualified';
    } else {
      const request = await readFile('/input/request.md', 'utf8');
      event('actor-start');
      const prompt = `${request}\n\nRead the task fixtures in /work. Write requested artifacts under /output.\n`;
      if (job.runtime.nativeBridge === true) {
        const session = createSession({
          model: job.runtime.model,
          prompt,
          maxTokens: job.maxTokens,
        });
        result.actor = await runNativeBridge({
          session,
          command: job.runtime.command,
          processOptions: { uid, gid: uid, cwd: '/work', env: environment },
          maxDurationMs: job.maxDurationMs,
        });
      } else result.actor = await runChild(job.runtime.command, job.maxDurationMs, prompt);
      await killActors();
      event('actor-stop', {
        code: result.actor.code,
        signal: result.actor.signal,
        reason: result.actor.reason,
        durationMs: result.actor.durationMs,
      });
      result.files = await outputFiles();
      result.status =
        result.actor.code === 0 && result.actor.reason === null ? 'completed' : 'failed';
      result.reason =
        result.status === 'completed'
          ? null
          : (result.actor.reason ?? 'Actor exited unsuccessfully');
    }
  } catch (error) {
    result.reason = error.message;
    event('failure', { message: error.message });
  }
  await killActors();
  console.log(JSON.stringify(result));
}

try {
  const job = JSON.parse(await readFile('/harness/job.json', 'utf8'));
  uid = job.actorUid;
  if (!Number.isSafeInteger(uid) || uid < 1000)
    throw new Error('A distinct unprivileged actor UID is required');
  if (process.argv[2] === 'probe') await probe(job);
  else await supervise(job);
} catch (error) {
  console.error(error.message);
  process.exitCode = 1;
}
