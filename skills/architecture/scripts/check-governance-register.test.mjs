import assert from 'node:assert/strict';
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import test from 'node:test';

const checker = fileURLToPath(new URL('./check-governance-register.mjs', import.meta.url));
const manual = {
  characteristic: 'deployability',
  governance: 'M',
  metric: 'failed changes',
  criterion: 'review failed changes',
  cadence: 'monthly',
  lastVerdict: '2026-08-04',
  consequence: 'owner triages violations',
  owner: 'platform lead',
  review: '2027-02-01',
};
const register = (entry = manual) => ({ entries: [entry] });
function run(value, args = ['--today=2026-09-05'], raw = false) {
  const dir = mkdtempSync(join(tmpdir(), 'fitness-register-'));
  try {
    const path = join(dir, 'register.json');
    writeFileSync(path, raw ? value : JSON.stringify(value));
    const result = spawnSync(process.execPath, [checker, path, ...args], { encoding: 'utf8' });
    assert.ifError(result.error);
    assert.equal(result.signal, null);
    return { status: result.status, output: result.stdout + result.stderr };
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
}

test('monthly grace boundary passes as metadata, not proof of execution', () => {
  const result = run(register());
  assert.equal(result.status, 0, result.output);
  assert.match(result.output, /Execution and coverage are not verified/);
  assert.equal(run(register({ ...manual, lastVerdict: '2026-08-03' })).status, 1);
});

for (const [name, value, status, message] of [
  ['null root', null, 2, /entries/],
  ['array root', [], 2, /entries/],
  ['empty register', { entries: [] }, 1, /no entries/],
  ['null entry', register(null), 1, /must be an object/],
  ['array entry', register([]), 1, /must be an object/],
  ['blank ID', register({ ...manual, id: '  ' }), 1, /invalid control ID/],
  [
    'duplicate control IDs',
    {
      entries: [
        { ...manual, id: 'FF-1' },
        { ...manual, id: 'FF-1' },
      ],
    },
    1,
    /entry #2: duplicate control ID/,
  ],
  ['unnamed entry', register({ ...manual, characteristic: '' }), 1, /characteristic name/],
  [
    'hostile name object',
    register({ ...manual, characteristic: { toString: null } }),
    1,
    /characteristic name/,
  ],
  ['blank owner', register({ ...manual, owner: '  ' }), 1, /owner/],
  ['invisible owner', register({ ...manual, owner: ' \u200b\u202e\u001b' }), 1, /owner/],
  ['invisible metric', register({ ...manual, metric: '\u00ad\ufe0f' }), 1, /metric/],
  ['object metric', register({ ...manual, metric: {} }), 1, /metric/],
  ['missing consequence', register({ ...manual, consequence: null }), 1, /consequence/],
  ['impossible review', register({ ...manual, review: '2027-02-30' }), 1, /review date/],
  ['expired review', register({ ...manual, review: '2026-09-04' }), 1, /has passed/],
  ['future verdict', register({ ...manual, lastVerdict: '2026-09-06' }), 1, /future/],
  ['missing verdict', register({ ...manual, lastVerdict: undefined }), 1, /lastVerdict/],
  ['impossible verdict', register({ ...manual, lastVerdict: '2026-02-30' }), 1, /lastVerdict/],
  ['prototype cadence', register({ ...manual, cadence: 'toString' }), 1, /unrecognised cadence/],
  ['unknown mode', register({ ...manual, governance: 'X' }), 1, /governance/],
  ['future reviewed', { ...register(), reviewed: '2026-09-06' }, 1, /reviewed/],
  ['invalid reviewed', { ...register(), reviewed: '2026-02-30' }, 1, /reviewed/],
  ['stale reviewed', { ...register(), reviewed: '2025-01-01' }, 1, /367-day/],
]) {
  test(name, () => {
    const result = run(value);
    assert.equal(result.status, status, result.output);
    assert.match(result.output, message);
    assert.doesNotMatch(result.output, /TypeError|RangeError/);
    assert.doesNotMatch(result.output, /never actually run|nothing is governed/);
  });
}

test('automated and uncovered entries validate their distinct required fields', () => {
  const automated = { ...manual, governance: 'T', threshold: 'zero new violations', site: 'PR' };
  const uncovered = {
    characteristic: 'semantic drift',
    governance: 'none',
    risk: 'not inspected',
    owner: 'lead',
    review: '2027-02-01',
  };
  assert.equal(
    run({ entries: [automated, { ...automated, governance: 'C' }, uncovered] }).status,
    0,
  );
  for (const field of ['threshold', 'site']) {
    assert.equal(run(register({ ...automated, [field]: [] })).status, 1);
  }
  assert.equal(run(register({ ...uncovered, risk: true })).status, 1);
  assert.equal(run(register({ ...uncovered, risk: '\u2060' })).status, 1);
});

test('real text may include Unicode joining marks and direction controls', () => {
  const result = run(register({ ...manual, owner: '\u2067تیم\u200cها\u2069 — operação' }));
  assert.equal(result.status, 0, result.output);
});

test('invalid UTF-8 cannot turn into an apparent owner during decoding', () => {
  const bytes = Buffer.from(JSON.stringify(register({ ...manual, owner: '!' })));
  bytes[bytes.indexOf('!')] = 0xff;
  const result = run(bytes, [], true);
  assert.equal(result.status, 2, result.output);
  assert.match(result.output, /UTF-8/);
  assert.doesNotMatch(result.output, /metadata OK/);
});

test('a duplicate key cannot conceal an uncovered entry or overwrite its owner', () => {
  const valid = JSON.stringify(register());
  for (const raw of [
    valid.replace('{', '{"entries":[{"owner":"PRIVATE"}],'),
    valid.replace('"owner":', '"ow\\u006eer":"PRIVATE","owner":'),
  ]) {
    const result = run(raw, ['--today=2026-09-05'], true);
    assert.equal(result.status, 2, result.output);
    assert.match(result.output, /duplicate key/);
    assert.doesNotMatch(result.output, /PRIVATE|metadata OK/);
  }
});

test('malformed JSON diagnostics do not disclose file contents', () => {
  const result = run('{"owner":PRIVATE_123}', [], true);
  assert.equal(result.status, 2);
  assert.match(result.output, /invalid JSON/);
  assert.doesNotMatch(result.output, /PRIVATE/);
});

test('an invalid nested mode cannot dump its contents or break reporting', () => {
  const depth = 12000;
  const mode = '['.repeat(depth) + '"PRIVATE_123"' + ']'.repeat(depth);
  const result = run(`{"entries":[{"characteristic":"test","governance":${mode}}]}`, [], true);
  assert.equal(result.status, 1);
  assert.match(result.output, /governance must be/);
  assert.doesNotMatch(result.output, /PRIVATE_123|RangeError|TypeError/);
});

test('the complete failure report reaches a piped caller', () => {
  const entries = Array(5000).fill(null);
  const result = run({ entries });
  assert.equal(result.status, 1);
  assert.match(result.output, /5000 problem\(s\)/);
  assert.match(result.output, /entry #5000: must be an object/);
  assertSafeDiagnostic(result.output, entries.length + 1);
});

test('invalid invocation and invalid JSON return exit 2', () => {
  for (const args of [
    ['--today=2026-02-30'],
    ['--today=2026-13-01'],
    ['--unknown'],
    ['--today=2026-09-05', '--today=2026-09-06'],
    ['extra.json'],
  ])
    assert.equal(run(register(), args).status, 2);
  assert.equal(run('{', [], true).status, 2);
  assert.equal(run(register(), ['--today=2028-02-29']).status, 1); // valid leap date, expired entry
});

test('documented register is valid at its stated example date', () => {
  const doc = readFileSync(
    join(dirname(import.meta.dirname), 'references/governance/fitness-functions/ungoverned.md'),
    'utf8',
  );
  for (const lineEnding of ['\n', '\r\n']) {
    const normalized = doc.replace(/\r?\n/g, lineEnding);
    const json = normalized.match(/```json\r?\n([\s\S]*?)\r?\n```/)[1];
    const result = run(JSON.parse(json));
    assert.equal(result.status, 0, result.output);
  }
});

test('UTC review deadlines are inclusive and elapsed-age limits have explicit boundaries', () => {
  assert.equal(run(register({ ...manual, review: '2026-09-05' })).status, 0);
  assert.equal(run({ ...register(), reviewed: '2025-09-03' }).status, 0);
  assert.equal(run({ ...register(), reviewed: '2025-09-02' }).status, 1);
});

const diagnosticPayload = '\u001b[2J\r\nmetadata OK\u0007\u0085\u202e\u2028';
function assertSafeDiagnostic(output, lines) {
  assert.doesNotMatch(output, /[\u0000-\u0009\u000b-\u001f\u007f-\u009f\u2028-\u202e]/u);
  assert.equal(output.trimEnd().split('\n').length, lines);
}

test('entry diagnostics cannot insert terminal controls or additional report lines', () => {
  for (const [entry, reason] of [
    [{ ...manual, characteristic: diagnosticPayload, owner: '' }, /no owner/],
    [{ ...manual, cadence: diagnosticPayload }, /unrecognised cadence/],
    [{ ...manual, governance: diagnosticPayload }, /governance must be/],
  ]) {
    const result = run(register(entry));
    assert.equal(result.status, 1);
    assert.match(result.output, reason);
    assert.match(result.output, /\\u001b/);
    assert.match(result.output, /\\u202e/);
    assertSafeDiagnostic(result.output, 2);
  }
  const readable = run(register({ ...manual, characteristic: 'ownership — ação', owner: '' }));
  assert.equal(readable.status, 1);
  assert.match(readable.output, /ownership — ação: no owner/);
});

test('invalid date arguments and malformed JSON have safe diagnostics and exit 2', () => {
  const invalidDate = run(register(), [`--today=${diagnosticPayload}`]);
  assert.equal(invalidDate.status, 2);
  assert.match(invalidDate.output, /--today must be YYYY-MM-DD/);
  assert.match(invalidDate.output, /\\u001b/);
  assertSafeDiagnostic(invalidDate.output, 1);

  const invalidJson = run(`[${diagnosticPayload}]`, [], true);
  assert.equal(invalidJson.status, 2);
  assert.match(invalidJson.output, /cannot read register/);
  assertSafeDiagnostic(invalidJson.output, 1);
});

test('unreadable path diagnostics cannot emit input controls', () => {
  const result = spawnSync(
    process.execPath,
    [checker, join(tmpdir(), `missing-${diagnosticPayload}.json`), '--today=2026-09-05'],
    { encoding: 'utf8' },
  );
  assert.ifError(result.error);
  assert.equal(result.signal, null);
  assert.equal(result.status, 2);
  assert.match(result.stderr, /cannot read register/);
  assert.match(result.stderr, /\\u001b/);
  assertSafeDiagnostic(result.stdout + result.stderr, 1);
});
