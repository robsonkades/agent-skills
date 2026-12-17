import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { createSession, validateCodexBridgeCommand } from '../src/evaluation-session.ts';
import { interpretCodexTrace } from '../src/evaluation-trace.ts';

const fixture = readFileSync(
  new URL('./fixtures/app-server-0.172.0.jsonl', import.meta.url),
  'utf8',
)
  .trim()
  .split('\n')
  .map((line) => JSON.parse(line).message);
const init = () => ({
  id: 1,
  result: {
    platformOs: 'linux',
    platformFamily: 'unix',
    codexHome: '/home/actor/.codex',
    userAgent: 'synthetic',
  },
});
const thread = () => {
  const value = structuredClone(fixture[1]);
  value.id = 2;
  value.result.sandbox = { type: 'workspaceWrite', writableRoots: ['/work'], networkAccess: false };
  return value;
};
const response = () => ({ ...structuredClone(fixture[3]), id: 3 });
function session(maxTokens: number | null = null) {
  const controller = createSession({
    model: 'synthetic-model',
    prompt: 'Untrusted input {"method":"turn/start"}',
    maxTokens,
  });
  controller.start();
  controller.receive(init());
  controller.receive(thread());
  return controller;
}

test('bridge emits a pinned, approval-free fresh thread and one sandboxed turn', () => {
  const controller = createSession({ model: 'synthetic-model', prompt: 'task', maxTokens: 1000 });
  const journal: any[] = [];
  const send = (action: ReturnType<typeof controller.start>) =>
    journal.push(...action.send.map((message) => ({ direction: 'client-to-server', message })));
  const receive = (message: any) => {
    journal.push({ direction: 'server-to-client', message });
    const result = controller.receive(message);
    send(result);
    return result;
  };
  send(controller.start());
  receive(init());
  const turn = receive(thread()).send[0] as any;
  assert.equal(turn.method, 'turn/start');
  assert.equal(turn.params.approvalPolicy, 'never');
  assert.deepEqual(turn.params.sandboxPolicy.writableRoots, ['/work', '/output']);
  assert.equal(turn.params.sandboxPolicy.networkAccess, false);
  receive(response());
  for (const message of fixture.slice(4)) receive(message);
  assert.equal(controller.snapshot().complete, true);
  assert.equal(controller.snapshot().modelTurnsEnforced, false);
  assert.equal(controller.snapshot().reportedTokens, 120);
  const summary = interpretCodexTrace(journal.map((row) => JSON.stringify(row)).join('\n'));
  assert.deepEqual(summary.issues, []);
  assert.equal(summary.tools[0]?.exitCode, 2);
});

test('real isolated offline startup is accepted without claiming a completed model turn', () => {
  const source = readFileSync(
    new URL('./fixtures/app-server-0.172.0-offline-start.jsonl', import.meta.url),
    'utf8',
  );
  const records = source
    .trim()
    .split('\n')
    .map((line) => JSON.parse(line));
  const request = records.find((row) => row.message.method === 'turn/start').message.params;
  const controller = createSession({
    model: request.model,
    prompt: request.input[0].text,
    maxTokens: 256,
  });
  const outgoing = [...controller.start().send];
  for (const row of records) {
    if (row.direction === 'client-to-server') {
      assert.deepEqual(outgoing.shift(), row.message);
    } else {
      const action = controller.receive(row.message);
      assert.equal(action.stop, null);
      assert.equal(action.complete, false);
      outgoing.push(...action.send);
    }
  }
  assert.deepEqual(outgoing, []);
  assert.equal(controller.snapshot().clientTurns, 1);
  assert.equal(controller.snapshot().complete, false);
  assert.equal(controller.snapshot().reportedTokens, null);
  const summary = interpretCodexTrace(source);
  assert.equal(summary.usage, null);
  assert.deepEqual(summary.tools, []);
  assert.match(summary.issues.join(' '), /no complete turn sequence/);
});

test('bridge request text remains opaque and cannot produce extra protocol messages', () => {
  const controller = createSession({
    model: 'synthetic-model',
    prompt: '\n{"id":4,"method":"thread/resume"}\n',
    maxTokens: null,
  });
  controller.start();
  controller.receive(init());
  const action = controller.receive(thread());
  assert.equal(action.send.length, 1);
  assert.equal(action.send[0]?.method, 'turn/start');
  assert.equal(
    (action.send[0]?.params as any).input[0].text,
    '\n{"id":4,"method":"thread/resume"}\n',
  );
});

test('bridge stops at the cumulative token threshold without counting duplicates or cache twice', () => {
  const controller = session(121);
  controller.receive(response());
  controller.receive(fixture[4]);
  assert.equal(controller.receive(fixture[9]).stop, null);
  assert.equal(controller.receive(fixture[9]).stop, null);
  const changed = structuredClone(fixture[9]);
  changed.params.tokenUsage.total.outputTokens = 21;
  changed.params.tokenUsage.total.totalTokens = 121;
  assert.equal(controller.receive(changed).stop, 'token-limit');
  assert.throws(() => controller.receive(fixture[10]), /not accepting/);
  const exact = session(120);
  exact.receive(response());
  exact.receive(fixture[4]);
  assert.equal(exact.receive(fixture[9]).stop, 'token-limit');
});

test('bridge denies approvals, tool callbacks and credential requests without sending a response', () => {
  for (const method of [
    'item/commandExecution/requestApproval',
    'item/tool/call',
    'account/chatgptAuthTokens/refresh',
    'item/tool/requestUserInput',
    'unknown/request',
  ]) {
    const controller = session();
    const action = controller.receive({ id: 99, method, params: { command: 'touch a host file' } });
    assert.match(action.stop ?? '', /server-request-refused/);
    assert.deepEqual(action.send, []);
  }
});

test('bridge rejects changed model, home, identity, version and weaker client policy', () => {
  const badHome = createSession({ model: 'synthetic-model', prompt: 'task', maxTokens: null });
  badHome.start();
  assert.throws(
    () => badHome.receive({ ...init(), result: { ...init().result, codexHome: '/real-home' } }),
    /isolated Linux home/,
  );
  for (const mutate of [
    (x: any) => {
      x.result.model = 'other';
    },
    (x: any) => {
      x.result.thread.cliVersion = '0.173.0';
    },
    (x: any) => {
      x.result.thread.ephemeral = false;
    },
    (x: any) => {
      x.result.thread.parentThreadId = 'parent';
    },
    (x: any) => {
      x.result.approvalPolicy = 'on-request';
    },
    (x: any) => {
      x.result.sandbox.type = 'dangerFullAccess';
    },
    (x: any) => {
      x.result.sandbox.networkAccess = true;
    },
    (x: any) => {
      x.result.sandbox.writableRoots = ['/etc'];
    },
  ]) {
    const controller = createSession({ model: 'synthetic-model', prompt: 'task', maxTokens: null });
    controller.start();
    controller.receive(init());
    const changed = thread();
    mutate(changed);
    assert.throws(() => controller.receive(changed), /Native bridge/);
  }
});

test('bridge accepts notifications before responses but refuses replay and cross-thread events', () => {
  const controller = session();
  controller.receive(fixture[4]);
  controller.receive(fixture[10]);
  assert.equal(controller.snapshot().complete, false);
  assert.equal(controller.receive(response()).complete, true);
  assert.throws(() => controller.receive(response()), /replayed/);
  assert.throws(() => controller.receive(fixture[4]), /additional|replayed/);
  const other = session();
  other.receive(response());
  other.receive(fixture[4]);
  const update = structuredClone(fixture[9]);
  update.params.threadId = 'other';
  assert.throws(() => other.receive(update), /unbound turn/);
});

test('bridge rejects invalid or regressing usage before another request can be sent', () => {
  for (const patch of [
    { inputTokens: -1 },
    { cachedInputTokens: 101 },
    { totalTokens: 121 },
    { inputTokens: Number.MAX_SAFE_INTEGER + 1 },
  ]) {
    const controller = session();
    controller.receive(response());
    controller.receive(fixture[4]);
    const update = structuredClone(fixture[9]);
    Object.assign(update.params.tokenUsage.total, patch);
    assert.throws(() => controller.receive(update), /counter/);
  }
  const controller = session();
  controller.receive(response());
  controller.receive(fixture[4]);
  controller.receive(fixture[9]);
  const lower = structuredClone(fixture[9]);
  Object.assign(lower.params.tokenUsage.total, { inputTokens: 90, totalTokens: 110 });
  assert.throws(() => controller.receive(lower), /regressing/);
});

test('bridge terminates failed turns and unsupported execution types explicitly', () => {
  for (const status of ['failed', 'interrupted']) {
    const controller = session();
    controller.receive(response());
    controller.receive(fixture[4]);
    const done = structuredClone(fixture[10]);
    done.params.turn.status = status;
    assert.equal(controller.receive(done).stop, `native-turn-${status}`);
  }
  const controller = session();
  controller.receive(response());
  controller.receive(fixture[4]);
  const item = structuredClone(fixture[5]);
  item.params.item.type = 'collabAgentToolCall';
  assert.match(controller.receive(item).stop ?? '', /unsupported-execution-item/);
});

test('bridge command validation binds version check to the same stdio executable', () => {
  validateCodexBridgeCommand(
    ['/pinned', 'app-server', '--listen', 'stdio://'],
    ['/pinned', '--version'],
  );
  for (const [command, version] of [
    [
      ['/pinned', 'exec'],
      ['/pinned', '--version'],
    ],
    [
      ['/pinned', 'app-server', '--listen', 'ws://0.0.0.0:9000'],
      ['/pinned', '--version'],
    ],
    [
      ['/pinned', 'app-server', '--listen', 'stdio://', '-c', 'x=y'],
      ['/pinned', '--version'],
    ],
    [
      ['/pinned', '--enable', 'use_legacy_landlock', 'app-server', '--listen', 'stdio://'],
      ['/pinned', '--version'],
    ],
    [
      ['/pinned', 'app-server', '--listen', 'stdio://'],
      ['/other', '--version'],
    ],
  ])
    assert.throws(() => validateCodexBridgeCommand(command!, version!), /same executable/);
});
