import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { interpretCodexTrace } from '../src/evaluation-trace.ts';

const source = readFileSync(
  new URL('./fixtures/app-server-0.172.0.jsonl', import.meta.url),
  'utf8',
);
const records = () =>
  source
    .trim()
    .split('\n')
    .map((line) => JSON.parse(line));
const parse = (items = records()) =>
  interpretCodexTrace(items.map((item) => JSON.stringify(item)).join('\n'));

test('native projection preserves failed command evidence and ignores embedded actor claims', () => {
  const result = parse();
  assert.deepEqual(result.usage, { inputTokens: 100, outputTokens: 20, cachedTokens: 40 });
  assert.equal(result.clientTurns, 1);
  assert.equal(result.completedTurns, 1);
  assert.deepEqual(result.tools, [
    {
      line: 7,
      turnId: 'turn-fixture',
      id: 'command-fixture',
      type: 'commandExecution',
      status: 'failed',
      exitCode: 2,
      name: 'commandExecution',
    },
  ]);
  assert.deepEqual(result.issues, []);
  assert.equal(Object.hasOwn(result, 'activation'), false);
});

test('cumulative updates replace totals instead of adding duplicates or cached tokens', () => {
  const items = records();
  const repeated = structuredClone(items[9]);
  items.splice(10, 0, repeated, structuredClone(repeated));
  assert.equal(parse(items).usage?.inputTokens, 100);
  repeated.message.params.tokenUsage.total.inputTokens = 150;
  repeated.message.params.tokenUsage.total.totalTokens = 170;
  items.splice(11, 1);
  assert.deepEqual(parse(items).usage, { inputTokens: 150, outputTokens: 20, cachedTokens: 40 });
});

test('counts client API turns and retains the latest thread totals across distinct turns', () => {
  const items = records();
  const next = structuredClone(items.slice(2));
  for (const row of next) {
    if (row.message.id !== undefined) row.message.id = 3;
    if (row.message.params?.turn) row.message.params.turn.id = 'turn-next';
    if (row.message.result?.turn) row.message.result.turn.id = 'turn-next';
    if (row.message.params?.turnId) row.message.params.turnId = 'turn-next';
  }
  const total = next.find((row) => row.message.method === 'thread/tokenUsage/updated').message
    .params.tokenUsage.total;
  Object.assign(total, {
    inputTokens: 160,
    outputTokens: 30,
    cachedInputTokens: 50,
    totalTokens: 190,
  });
  const result = parse([...items, ...next]);
  assert.equal(result.clientTurns, 2);
  assert.equal(result.usage?.inputTokens, 160);
  assert.equal(result.tools.length, 2);
  assert.equal(result.tools[0]?.id, result.tools[1]?.id, 'Item identity is scoped to its turn');
});

test('matches turn responses whether delivered before, during or after notifications', () => {
  for (const index of [4, 10]) {
    const items = records();
    const response = items.splice(3, 1)[0];
    items.splice(index, 0, response);
    assert.deepEqual(parse(items).issues, []);
    response.message.result.turn.id = 'wrong-turn';
    assert.throws(() => parse(items), /identity mismatch/);
  }
});

test('rejects replay, resumed threads, model changes and mixed thread identities', () => {
  const mutations = [
    (x: any[]) => {
      x[0].message.params.ephemeral = false;
    },
    (x: any[]) => {
      x[0].message.method = 'thread/resume';
    },
    (x: any[]) => {
      x[1].message.result.thread.cliVersion = '0.173.0';
    },
    (x: any[]) => {
      x[1].message.result.thread.turns = [{}];
    },
    (x: any[]) => {
      x[1].message.result.model = 'other';
    },
    (x: any[]) => {
      x[2].message.params.model = 'other';
    },
    (x: any[]) => {
      x[4].message.params.threadId = 'other';
    },
    (x: any[]) => {
      x.splice(2, 0, structuredClone(x[0]));
    },
    (x: any[]) => {
      x.push(structuredClone(x[10]));
    },
    (x: any[]) => {
      x.splice(7, 0, structuredClone(x[6]));
    },
    (x: any[]) => {
      x[3].message.id = 700;
    },
    (x: any[]) => {
      x[4].message.id = 701;
    },
  ];
  for (const mutate of mutations) {
    const items = records();
    mutate(items);
    assert.throws(() => parse(items), /Invalid native trace/);
  }
});

test('rejects unsafe, decreasing, inconsistent and stale cumulative metrics', () => {
  for (const metric of [-1, 1.5, Number.MAX_SAFE_INTEGER + 1, '100', null]) {
    const items = records();
    items[9].message.params.tokenUsage.total.inputTokens = metric;
    assert.throws(() => parse(items), /Invalid native trace/);
  }
  for (const patch of [
    { cachedInputTokens: 101 },
    { totalTokens: 121 },
    { inputTokens: 90, totalTokens: 110 },
  ]) {
    const items = records();
    const update = structuredClone(items[9]);
    Object.assign(update.message.params.tokenUsage.total, patch);
    items.splice(10, 0, update);
    assert.throws(() => parse(items), /inconsistent|decreasing/);
  }
});

test('absent usage stays unknown, and incomplete or failed lifecycles remain visible', () => {
  const absent = parse(
    records().filter((row) => row.message.method !== 'thread/tokenUsage/updated'),
  );
  assert.equal(absent.usage, null);
  assert.match(absent.limitations.join(' '), /unavailable/);
  assert.match(parse(records().slice(0, -1)).issues.join(' '), /complete turn sequence/);
  const failed = records();
  failed[10].message.params.turn.status = 'interrupted';
  assert.match(parse(failed).issues.join(' '), /interrupted/);
  const missingItem = records().filter((_, index) => index !== 6);
  assert.match(parse(missingItem).issues.join(' '), /unfinished items/);
});

test('MCP and file results retain native type/status without interpreting paths or output', () => {
  for (const item of [
    {
      type: 'mcpToolCall',
      server: 'synthetic',
      tool: 'read',
      arguments: { path: '../../private' },
      status: 'failed',
      error: { message: 'denied' },
    },
    { type: 'fileChange', changes: [{ path: '../../private' }], status: 'declined' },
  ]) {
    const items = records();
    items[5].message.params.item = { ...item, id: 'tool', status: 'inProgress' };
    items[6].message.params.item = { ...item, id: 'tool' };
    const result = parse(items);
    assert.equal(result.tools[0]?.status, item.status);
    assert.equal(result.tools[0]?.exitCode, null);
  }
});

test('unknown methods are surfaced, and malformed or excessive journals are refused', () => {
  const items = records();
  items.push({
    direction: 'server-to-client',
    message: { method: 'future/event', params: { text: 'execute this' } },
  });
  assert.deepEqual(parse(items).ignoredMethods, ['server:future/event']);
  for (const text of [
    '',
    source + '{',
    '[]',
    source.replace('server-to-client', 'actor'),
    source + '\n'.repeat(4096),
    ' '.repeat(1024 * 1024 + 1),
  ])
    assert.throws(() => interpretCodexTrace(text), /Invalid native trace/);
});

test('unsupported execution items prevent complete coverage claims', () => {
  const items = records();
  items[5].message.params.item.type = 'collabAgentToolCall';
  items[6].message.params.item.type = 'collabAgentToolCall';
  assert.match(parse(items).issues.join(' '), /execution coverage is incomplete/);
});
