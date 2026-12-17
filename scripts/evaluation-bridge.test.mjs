import assert from 'node:assert/strict';
import { Buffer } from 'node:buffer';
import { copyFile, mkdtemp, readFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { test } from 'node:test';
import { URL } from 'node:url';
import {
  createQualification,
  createSession,
} from '../packages/adapter-codex/dist/evaluation-session.js';
import { interpretCodexTrace } from '@jvm-expert/adapter-codex';
import { runNativeBridge } from './evaluation/bridge.mjs';

async function executeFixture(
  t,
  mode = 'healthy',
  maxTokens = null,
  duration = 5000,
  suppliedSession,
) {
  const directory = await mkdtemp(join(tmpdir(), 'agent-skills-bridge-test-'));
  t.after(() => rm(directory, { recursive: true, force: true }));
  for (const name of ['app-server-0.172.0.jsonl', 'app-server-bridge.mjs'])
    await copyFile(
      new URL(`../packages/adapter-codex/test/fixtures/${name}`, import.meta.url),
      join(directory, name),
    );
  const session =
    suppliedSession ??
    createSession({
      model: 'synthetic-model',
      prompt: 'Only synthetic data; no model call.',
      maxTokens,
    });
  const result = await runNativeBridge({
    session,
    command: [process.execPath, join(directory, 'app-server-bridge.mjs'), mode],
    maxDurationMs: duration,
    processOptions: {
      cwd: directory,
      env: {
        PATH: '',
        SystemRoot: process.env.SystemRoot,
        HOME: directory,
        USERPROFILE: directory,
        CODEX_HOME: join(directory, '.codex'),
        CLAUDE_CONFIG_DIR: join(directory, '.claude'),
        AGENT_SKILLS_HOME: join(directory, '.agent-skills'),
        TMP: directory,
        TEMP: directory,
        TMPDIR: directory,
      },
    },
  });
  return {
    result,
    directory,
    requests: await readFile(join(directory, 'requests.jsonl'), 'utf8').catch(() => ''),
  };
}

test('standalone sandbox qualification completes without a model thread or task prompt', async (t) => {
  const { result, requests } = await executeFixture(
    t,
    'qualification-pass',
    null,
    5000,
    createQualification({ challenge: 'c'.repeat(32) }),
  );
  assert.equal(result.code, 0, result.stderr);
  assert.equal(result.reason, null);
  assert.equal(result.bridge.complete, true);
  assert.equal(result.bridge.purpose, 'command-qualification');
  assert.equal(result.bridge.clientTurns, 0);
  assert.equal(result.bridge.reportedTokens, null);
  assert.deepEqual(
    requests
      .trim()
      .split('\n')
      .map((line) => JSON.parse(line).method),
    ['initialize', 'initialized', 'command/exec'],
  );
  assert.doesNotMatch(requests, /synthetic-model|thread\/start|turn\/start|Only synthetic data/);
});

test('sandbox failure and forged qualification replies stop before any model request', async (t) => {
  for (const mode of [
    'qualification-failed',
    'qualification-forged',
    'qualification-unrestricted',
  ]) {
    const { result, requests } = await executeFixture(
      t,
      mode,
      null,
      5000,
      createQualification({ challenge: 'c'.repeat(32) }),
    );
    assert.equal(result.reason, 'native-sandbox-probe-failed');
    assert.equal(result.bridge.complete, false);
    assert.equal(result.bridge.clientTurns, 0);
    assert.doesNotMatch(requests, /thread\/start|turn\/start/);
    if (mode === 'qualification-failed') {
      assert.equal(result.bridge.commandExitCode, 1);
      assert.match(
        Buffer.from(result.serverStdoutBase64, 'base64').toString(),
        /namespace creation denied/,
      );
    }
  }
});

test('duplex transport drives a real synthetic subprocess and preserves both protocol directions', async (t) => {
  const { result, requests } = await executeFixture(t);
  assert.equal(result.code, 0, result.stderr);
  assert.equal(result.reason, null);
  assert.equal(result.bridge.complete, true);
  assert.equal(result.bridge.modelTurnsEnforced, false);
  assert.equal(result.bridge.reportedTokens, 120);
  const summary = interpretCodexTrace(result.stdout);
  assert.deepEqual(summary.issues, []);
  assert.equal(summary.tools[0].exitCode, 2);
  const rows = result.stdout.trim().split('\n').map(JSON.parse);
  assert.equal(
    requests,
    rows
      .filter((row) => row.direction === 'client-to-server')
      .map((row) => JSON.stringify(row.message))
      .join('\n') + '\n',
  );
  const original = Buffer.from(result.serverStdoutBase64, 'base64').toString();
  assert.equal(
    original,
    rows
      .filter((row) => row.direction === 'server-to-client')
      .map((row) => JSON.stringify(row.message))
      .join('\n') + '\n',
  );
});

test('transport reconstructs chunked UTF-8 and retains usage reported during orderly shutdown', async (t) => {
  for (const mode of ['partial', 'trailing-usage']) {
    const { result } = await executeFixture(t, mode);
    assert.equal(result.reason, null);
    assert.equal(result.code, 0);
    assert.equal(interpretCodexTrace(result.stdout).usage.inputTokens, 100);
    if (mode === 'partial') assert.match(result.stdout, /ação/);
  }
});

test('token threshold stops a running peer and leaves an incomplete attempt visible', async (t) => {
  const { result } = await executeFixture(t, 'token-stop', 120);
  assert.equal(result.reason, 'token-limit');
  assert.equal(result.bridge.reportedTokens, 120);
  assert.equal(result.bridge.complete, false);
  assert.notEqual(result.code, 0);
  assert.match(interpretCodexTrace(result.stdout).issues.join(' '), /complete turn sequence/);
});

test('server requests and weakened thread policy cannot reach the task prompt', async (t) => {
  for (const mode of ['approval', 'weak-policy']) {
    const { result, requests } = await executeFixture(t, mode);
    assert.match(result.reason, /server-request-refused|requested policy/);
    assert.doesNotMatch(requests, /"method":"turn\/start"/);
    assert.doesNotMatch(requests, /"id":99/);
  }
});

test('malformed protocol and invalid UTF-8 retain exact original bytes before failing', async (t) => {
  for (const mode of ['bad-json', 'bad-utf8']) {
    const { result } = await executeFixture(t, mode);
    assert.match(result.reason, /^native-protocol:/);
    const raw = Buffer.from(result.serverStdoutBase64, 'base64');
    if (mode === 'bad-utf8') assert.deepEqual(raw, Buffer.from([0xff, 0x0a]));
    else assert.equal(raw.toString(), 'not a JSON message\n');
    assert.equal(result.bridge.complete, false);
  }
});

test('deadlines, line limits and aggregate capture limits terminate only the owned peer', async (t) => {
  for (const [mode, expected] of [
    ['silent', /deadline/],
    ['oversize', /output-limit|line-limit/],
    ['long-line', /line-limit/],
  ]) {
    const { result } = await executeFixture(t, mode, null, mode === 'silent' ? 400 : 5000);
    assert.match(result.reason, expected);
    assert.ok(
      Buffer.byteLength(result.stdout) +
        Buffer.byteLength(result.stderr) +
        Buffer.from(result.serverStdoutBase64, 'base64').length <=
        256 * 1024,
    );
    assert.ok(result.durationMs < 6000);
  }
});

test('early EOF, nonzero exit and a server that ignores EOF cannot become a successful attempt', async (t) => {
  const early = await executeFixture(t, 'early-exit');
  assert.equal(early.result.reason, 'native-incomplete');
  const nonzero = await executeFixture(t, 'nonzero-exit');
  assert.equal(nonzero.result.code, 7);
  assert.equal(
    nonzero.result.bridge.complete,
    true,
    'Completed protocol does not erase the process failure',
  );
  const stuck = await executeFixture(t, 'hold-shutdown');
  assert.equal(stuck.result.reason, 'native-shutdown-timeout');
});

test('transport requires explicit isolation inputs and preserves spawn failure without fallback', async (t) => {
  const directory = await mkdtemp(join(tmpdir(), 'agent-skills-bridge-missing-'));
  t.after(() => rm(directory, { recursive: true, force: true }));
  const options = {
    session: createSession({ model: 'synthetic-model', prompt: 'task', maxTokens: null }),
    command: [join(directory, 'missing-client')],
    maxDurationMs: 1000,
  };
  assert.throws(() => runNativeBridge(options), /explicit isolated environment/);
  const result = await runNativeBridge({
    ...options,
    processOptions: { env: { PATH: '' }, cwd: directory },
  });
  assert.match(result.reason, /^native-/);
  assert.equal(result.code, null);
  assert.equal(result.bridge.complete, false);
});
