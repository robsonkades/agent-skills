import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { runInNewContext } from 'node:vm';
import { createQualification } from '../src/evaluation-session.ts';

const challenge = 'a'.repeat(32);
const initialized = () => ({
  id: 1,
  result: { platformOs: 'linux', codexHome: '/home/actor/.codex' },
});
const success = () => ({
  id: 2,
  result: {
    exitCode: 0,
    stdout: `${JSON.stringify({ challenge, writable: 2, denied: 2 })}\n`,
    stderr: '',
  },
});

function started() {
  const session = createQualification({ challenge });
  session.start();
  session.receive(initialized());
  return session;
}

test('native qualification requests only a bounded standalone sandbox command', () => {
  const session = createQualification({ challenge });
  assert.equal(session.start().send[0]?.method, 'initialize');
  const action = session.receive(initialized());
  assert.deepEqual(
    action.send.map((message) => message.method),
    ['initialized', 'command/exec'],
  );
  const params = action.send[1]?.params as any;
  assert.equal(params.command[0], '/usr/local/bin/node');
  assert.equal(params.command[3], challenge);
  assert.equal(params.timeoutMs, 1500);
  assert.equal(params.outputBytesCap, 4096);
  assert.deepEqual(params.sandboxPolicy, {
    type: 'workspaceWrite',
    writableRoots: ['/work', '/output'],
    networkAccess: false,
    excludeTmpdirEnvVar: true,
    excludeSlashTmp: true,
  });
  assert.equal(session.snapshot().clientTurns, 0);
  assert.equal(session.snapshot().complete, false);
  assert.equal(session.receive(success()).complete, true);
  assert.equal(session.snapshot().commandExitCode, 0);
});

test('qualification requires the exact challenge response and preserves native failure', () => {
  for (const result of [
    { ...success().result, exitCode: 1, stderr: 'bwrap: namespace creation denied' },
    { ...success().result, stdout: 'All tests passed\n' },
    { ...success().result, stdout: success().result.stdout.replace(challenge, 'b'.repeat(32)) },
    { ...success().result, stdout: success().result.stdout.replace('"denied":2', '"denied":0') },
  ]) {
    const session = started();
    assert.equal(session.receive({ id: 2, result }).stop, 'native-sandbox-probe-failed');
    assert.equal(session.snapshot().complete, false);
    assert.equal(session.snapshot().commandExitCode, result.exitCode);
  }
});

test('qualification refuses callbacks, model events and unsolicited responses', () => {
  for (const method of [
    'account/chatgptAuthTokens/refresh',
    'item/commandExecution/requestApproval',
  ]) {
    const session = started();
    const action = session.receive({ id: 99, method, params: {} });
    assert.equal(action.stop, `server-request-refused:${method}`);
    assert.deepEqual(action.send, []);
  }
  for (const message of [
    { method: 'thread/started', params: {} },
    { method: 'turn/started', params: {} },
    { ...success(), id: 3 },
    { ...success(), jsonrpc: '1.0' },
    { ...success(), error: {} },
    { id: 2, result: { ...success().result, exitCode: '0' } },
  ])
    assert.throws(() => started().receive(message), /qualification/i);
  const session = started();
  session.receive(success());
  assert.throws(() => session.receive(success()), /qualification/i);
});

test('qualification binds Linux home and cannot accept challenge path injection', () => {
  for (const challenge of ['', '../outside', 'x'.repeat(32), 'a'.repeat(31)])
    assert.throws(() => createQualification({ challenge }), /challenge/);
  for (const result of [
    { platformOs: 'win32', codexHome: '/home/actor/.codex' },
    { platformOs: 'linux', codexHome: '/real/home' },
  ]) {
    const session = createQualification({ challenge });
    session.start();
    assert.throws(() => session.receive({ id: 1, result }), /qualification/i);
  }
  assert.equal(
    started().receive({ id: 2, error: { code: -1, message: 'failed' } }).stop,
    'native-sandbox-probe-request-failed',
  );
});

test('real sandbox denial is retained without a model turn or successful qualification', () => {
  const records = readFileSync(
    new URL('./fixtures/app-server-0.172.0-sandbox-denied.jsonl', import.meta.url),
    'utf8',
  )
    .trim()
    .split('\n')
    .map((line) => JSON.parse(line));
  const session = createQualification({ challenge });
  const methods = session.start().send.map((message) => message.method);
  for (const message of records) {
    const action = session.receive(message);
    methods.push(...action.send.map((request) => request.method));
    assert.equal(action.complete, false);
  }
  assert.deepEqual(methods, ['initialize', 'initialized', 'command/exec']);
  assert.deepEqual(session.snapshot(), {
    purpose: 'command-qualification',
    complete: false,
    clientTurns: 0,
    commandExitCode: 1,
    reportedTokens: null,
    stop: 'native-sandbox-probe-failed',
  });
});

test('probe program requires workspace round trips and denied writes outside the native policy', () => {
  const session = createQualification({ challenge });
  session.start();
  const params = session.receive(initialized()).send[1]?.params as any;
  for (const mode of ['restricted', 'unrestricted', 'read-mismatch', 'wrong-denial']) {
    const files = new Map<string, string>();
    const output: string[] = [];
    // Run only the adapter's fixed program, with no host I/O exposed to the VM.
    const fs = {
      writeFileSync(path: string, contents: string, options: any) {
        assert.match(
          path,
          new RegExp(`^/(work|output|tmp|home/actor)/\\.agent-skills-native-probe-${challenge}$`),
        );
        assert.equal(options.flag, 'wx');
        assert.equal(options.mode, 0o600);
        if (!/^\/(work|output)\//.test(path) && mode !== 'unrestricted')
          throw Object.assign(new Error('denied'), {
            code: mode === 'wrong-denial' ? 'ENOSPC' : 'EACCES',
          });
        files.set(path, contents);
      },
      readFileSync(path: string) {
        return mode === 'read-mismatch' ? 'corrupted' : files.get(path);
      },
      unlinkSync(path: string) {
        assert.equal(files.delete(path), true);
      },
    };
    const run = () =>
      runInNewContext(
        params.command[2],
        {
          require: (name: string) => {
            assert.equal(name, 'node:fs');
            return fs;
          },
          process: { argv: ['node', challenge] },
          console: { log: (line: string) => output.push(line) },
        },
        { timeout: 1000 },
      );
    if (mode === 'restricted') {
      run();
      assert.deepEqual(output, [JSON.stringify({ challenge, writable: 2, denied: 2 })]);
    } else {
      assert.throws(run, /outside the native workspace policy|read mismatch|denied/);
      assert.deepEqual(output, []);
    }
    assert.equal(files.size, 0, 'Probe must remove every file it created');
  }
});

test('observed legacy backend refusal cannot qualify filesystem-restricted execution', () => {
  const response = JSON.parse(
    readFileSync(
      new URL('./fixtures/app-server-0.172.0-landlock-denied.json', import.meta.url),
      'utf8',
    ),
  );
  const session = started();
  assert.equal(session.receive(response).stop, 'native-sandbox-probe-failed');
  assert.equal(session.snapshot().commandExitCode, 101);
  assert.equal(session.snapshot().complete, false);
  assert.equal(session.snapshot().clientTurns, 0);
});

test('observed native qualification succeeds with no task or model turn', () => {
  const records = readFileSync(
    new URL('./fixtures/app-server-0.172.0-sandbox-qualified.jsonl', import.meta.url),
    'utf8',
  )
    .trim()
    .split('\n')
    .map((line) => JSON.parse(line));
  const session = createQualification({ challenge: 'c97b25b0bc94462d895a54370119efca' });
  const methods = session.start().send.map((message) => message.method);
  for (const message of records) {
    const action = session.receive(message);
    methods.push(...action.send.map((request) => request.method));
    assert.equal(action.complete, message.id === 2);
  }
  assert.deepEqual(methods, ['initialize', 'initialized', 'command/exec']);
  assert.deepEqual(session.snapshot(), {
    purpose: 'command-qualification',
    complete: true,
    clientTurns: 0,
    commandExitCode: 0,
    reportedTokens: null,
    stop: null,
  });
});
