import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';

const checker = fileURLToPath(new URL('./check-waivers.mjs', import.meta.url));
const guide = readFileSync(
  join(dirname(import.meta.dirname), 'references/governance/technical-debt-decisions/guide.md'),
  'utf8',
);
const fixtures = [...guide.matchAll(/```json\r?\n([\s\S]*?)\r?\n```/g)].map(([, value]) =>
  JSON.parse(value),
);
const [policy, report] = fixtures;
const [rule] = policy.standards;
const [waiver] = policy.waivers;
const [check] = report.checks;
const change = (fields) => ({ ...policy, waivers: [{ ...waiver, ...fields }] });
const scan = (fields) => ({ ...report, checks: [{ ...check, ...fields }] });

function run({ ledger = policy, result, previous, today = '2026-09-05', extra = [] } = {}) {
  const cwd = mkdtempSync(join(tmpdir(), 'architecture-waivers-'));
  try {
    const args = [checker, 'policy.json', '--today=' + today];
    const write = (file, value) =>
      writeFileSync(
        join(cwd, file),
        typeof value === 'string' || Buffer.isBuffer(value) ? value : JSON.stringify(value),
      );
    write('policy.json', ledger);
    if (previous !== undefined) {
      write('previous.json', previous);
      args.push('--previous=previous.json');
    }
    if (result !== undefined) {
      write('report.json', result);
      args.push('report.json', '--revision=candidate-7');
    }
    const child = spawnSync(process.execPath, [...args, ...extra], { cwd, encoding: 'utf8' });
    assert.ifError(child.error);
    assert.equal(child.signal, null);
    return { status: child.status, output: child.stdout + child.stderr };
  } finally {
    rmSync(cwd, { recursive: true, force: true });
  }
}

function expect(options, code, pattern) {
  const { status, output } = run(options);
  assert.equal(status, code, output);
  assert.match(output, pattern);
  assert.doesNotMatch(output, /TypeError|RangeError|PRIVATE|\u001b|\u202e/);
}

test('documented policy and report retain a failed edge and its explicit waiver', () => {
  assert.equal(fixtures.length, 2);
  expect({}, 0, /No execution/);
  expect(
    { result: report },
    0,
    /orders\.domain\.LegacyOrder -> legacy\.persistence\.OrderEntity: FAIL, covered by WAV-024 through 2026-09-30/,
  );
  expect(
    { ledger: { ...policy, waivers: [] }, result: scan({ findings: [] }) },
    0,
    /ARCH-DEP-001: PASS, examined 24/,
  );
  expect({ ledger: { ...policy, waivers: [] }, result: report }, 1, /no matching waiver/);
});

test('inclusive UTC boundaries, impossible dates and expiry without a code change', () => {
  for (const today of ['2026-09-01', '2026-09-30']) expect({ today }, 0, /records checked/);
  expect({ today: '2026-08-31' }, 1, /not yet active/);
  expect({ today: '2026-10-01', result: report }, 1, /expired/);
  for (const expires of [null, '2026-02-29', '2026-08-31', 'never', '2026-09-30Z'])
    expect({ ledger: change({ expires }) }, 1, /invalid UTC interval/);
});

test('every risk and accountability field is mandatory', () => {
  for (const field of [
    'owner',
    'reason',
    'risk',
    'issued',
    'expires',
    'remediation',
    'trackingIssue',
    'approvedBy',
    'approvalEvidence',
    'compensatingControl',
    'riskAccepted',
  ]) {
    expect({ ledger: change({ [field]: undefined }) }, 1, /WAV-024/);
  }
  expect({ ledger: change({ owner: ' \u200b\u202e' }) }, 1, /missing owner/);
  expect({ ledger: change({ riskAccepted: 'true' }) }, 1, /risk acceptance/);
});

test('waivers cannot authorize a forbidden rule, another team or a broader scope', () => {
  expect({ ledger: change({ standard: 'OTHER' }) }, 1, /unknown standard/);
  expect({ ledger: change({ approvedBy: 'other' }) }, 1, /unauthorized/);
  expect(
    { ledger: { ...policy, standards: [{ ...rule, waivable: false, approvers: [] }] } },
    1,
    /non-waivable/,
  );
  for (const source of ['*', 'orders.**', 'orders.?', '\u202e', {}, null])
    expect({ ledger: change({ scope: { ...waiver.scope, source } }) }, 1, /exact source/);
  expect({ ledger: change({ scope: { ...waiver.scope, environment: 'dev' } }) }, 1, /exact source/);
  for (const extra of [{ source: 'Another' }, { target: 'Another' }]) {
    const findings = [waiver.scope, { ...waiver.scope, ...extra }];
    expect({ result: scan({ findings }) }, 1, /finding #2 .*Another.*: FAIL, no matching/);
  }
  expect({ result: scan({ verifiedControls: [] }) }, 1, /missing verified control/);
});

test('missing coverage and invalid waivers cannot hide observed failures', () => {
  const partial = run({ result: scan({ complete: false }) });
  assert.equal(partial.status, 1);
  assert.match(partial.output, /INCONCLUSIVE/);
  assert.match(partial.output, /LegacyOrder -> legacy\.persistence\.OrderEntity: FAIL/);
  const expired = run({ result: report, today: '2026-10-01' });
  assert.equal(expired.status, 1);
  assert.match(expired.output, /expired/);
  assert.match(expired.output, /FAIL, no matching waiver/);
  assert.doesNotMatch(expired.output, /covered by/);
  expect(
    { result: scan({ findings: [{ source: 'PRIVATE\u001b', target: 'B' }] }) },
    1,
    /invalid scope/,
  );
});

test('disallow ambiguous rules, overlapping grants and in-place renewal', () => {
  expect({ ledger: { ...policy, standards: [rule, rule] } }, 1, /duplicate standard/);
  expect({ ledger: { ...policy, waivers: [waiver, waiver] } }, 1, /duplicate waiver ID/);
  const next = { ...waiver, id: 'WAV-025', expires: '2026-10-31', approvalEvidence: 'review-25' };
  expect({ ledger: { ...policy, waivers: [waiver, next] } }, 1, /overlapping/);
  expect({ previous: policy }, 0, /records checked/);
  expect({ ledger: change({ expires: next.expires }), previous: policy }, 1, /immutable/);
  expect({ ledger: change({ id: next.id }), previous: policy }, 1, /reused previous/);
  expect(
    { ledger: change({ ...next, issued: '2026-10-01' }), previous: policy, today: '2026-10-01' },
    0,
    /records checked/,
  );
});

test('a missing or duplicate check, unexamined subjects and wrong revision cannot clear', () => {
  for (const result of [
    { ...report, checks: [] },
    { ...report, revision: 'another' },
    scan({ complete: false }),
    scan({ examined: 0 }),
    scan({ examined: '1' }),
    scan({ findings: undefined }),
    scan({ standard: 'unlisted' }),
  ])
    expect({ result }, 1, /INCONCLUSIVE/);
  expect({ result: { ...report, checks: [check, check] } }, 1, /duplicate report/);
  expect({ result: scan({ findings: [null] }) }, 1, /invalid scope/);
  expect(
    { ledger: { ...policy, standards: [rule, { ...rule, id: 'SECOND' }] }, result: report },
    1,
    /SECOND: INCONCLUSIVE/,
  );
});

test('hostile input, ambiguous JSON and argument errors fail without disclosing content', () => {
  for (const ledger of [
    'PRIVATE',
    null,
    Buffer.from([255]),
    '{"standards":[],"waivers":[],"wai\\u0076ers":[]}',
    '{"standards":[],"waivers":[{"id":"PRIVATE","id":"x"}]}',
  ])
    expect({ ledger }, 2, /policy/);
  expect({ ledger: change({ id: 'PRIVATE\u001b[2J\n\u202e' }) }, 1, /invalid waiver/);
  expect({ ledger: { standards: [], waivers: [] } }, 1, /empty standards/);
  expect(
    { ledger: change({ reason: 'text containing {} "id": "a" and "id": "b"' }) },
    0,
    /records checked/,
  );
  for (const extra of [['--unknown'], ['--today=2026-09-05'], ['extra.json'], ['--revision=x']])
    expect({ extra }, 2, /usage/);
  expect({ today: '2026-02-29' }, 2, /usage/);
  expect({ result: {} }, 2, /report requires/);
});
