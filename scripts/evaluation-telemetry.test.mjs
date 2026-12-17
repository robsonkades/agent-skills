import assert from 'node:assert/strict';
import { Buffer } from 'node:buffer';
import { spawnSync } from 'node:child_process';
import { link, mkdir, mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { fileURLToPath, URL } from 'node:url';
import { test } from 'node:test';
import { digest } from './evaluation/files.mjs';
import {
  inspectTrace,
  interpretTelemetry,
  nativeBudgetIssues,
  telemetryInterpreter,
} from './evaluation/telemetry.mjs';

const fixture = await readFile(
  new URL('../packages/adapter-codex/test/fixtures/app-server-0.172.0.jsonl', import.meta.url),
);
const runtime = () => ({
  schemaVersion: 1,
  image: `sha256:${'a'.repeat(64)}`,
  agent: 'codex',
  purpose: 'offline-client',
  model: 'synthetic-model',
  client: {
    name: 'codex',
    version: 'codex-cli 0.172.0',
    versionCommand: ['/not-run', '--version'],
  },
  command: ['/not-run'],
  telemetry: { format: 'codex-app-server-v2-journal' },
});
async function temporary(t) {
  const directory = await mkdtemp(join(tmpdir(), 'agent-skills-telemetry-test-'));
  t.after(() => rm(directory, { recursive: true, force: true }));
  return directory;
}
async function input(t) {
  const root = await temporary(t);
  const config = join(root, 'runtime.json');
  const journal = join(root, 'journal.jsonl');
  await writeFile(config, JSON.stringify(runtime()));
  await writeFile(journal, fixture);
  return { root, config, journal };
}
const cliPath = fileURLToPath(new URL('./evaluate-skills.mjs', import.meta.url));
function cli(root, args) {
  return spawnSync(process.execPath, [cliPath, ...args], {
    cwd: root,
    encoding: 'utf8',
    timeout: 15000,
    env: {
      PATH: '',
      SystemRoot: process.env.SystemRoot,
      TEMP: root,
      TMP: root,
      TMPDIR: root,
      HOME: root,
      USERPROFILE: root,
      AGENT_SKILLS_HOME: join(root, '.agent-skills'),
      CLAUDE_CONFIG_DIR: join(root, '.claude'),
      CODEX_HOME: join(root, '.codex'),
    },
  });
}

test('offline trace CLI preserves raw bytes and provenance without executing a client', async (t) => {
  const { root, config, journal } = await input(t);
  await mkdir(join(root, '.agent-skills'));
  await writeFile(join(root, '.agent-skills/config.json'), '{broken user configuration');
  const result = cli(root, ['trace', config, journal]);
  assert.equal(result.status, 0, result.stderr);
  const output = JSON.parse(result.stdout);
  assert.equal(resolve(output.directory, '..'), resolve(root));
  assert.equal(output.summary.evidenceTrust, 'unverified-import');
  assert.equal(output.summary.rawSha256, digest(fixture));
  assert.deepEqual(await readFile(join(output.directory, 'native.jsonl')), fixture);
  assert.deepEqual(await readFile(journal), fixture);
  const again = JSON.parse(cli(root, ['trace', config, journal]).stdout);
  assert.notEqual(output.directory, again.directory);
});

test('trace CLI distinguishes usage errors, unsupported versions and incomplete captures', async (t) => {
  const { root, config, journal } = await input(t);
  assert.equal(cli(root, ['trace', config]).status, 2);
  assert.equal(cli(root, ['trace', config, journal, '--condition', 'current']).status, 2);
  const changed = runtime();
  changed.client.version = 'codex-cli 0.173.0';
  await writeFile(config, JSON.stringify(changed));
  const unsupported = cli(root, ['trace', config, journal]);
  assert.equal(unsupported.status, 3);
  assert.match(unsupported.stderr, /No native trace interpreter/);
  await writeFile(config, JSON.stringify(runtime()));
  await writeFile(journal, fixture.toString().trimEnd().split('\n').slice(0, -1).join('\n'));
  const incomplete = cli(root, ['trace', config, journal]);
  assert.equal(incomplete.status, 1, incomplete.stderr);
  assert.match(JSON.parse(incomplete.stdout).summary.issues.join(' '), /complete turn sequence/);
});

test('native interpreter selection is explicit and refuses mismatched model and UTF-8', () => {
  const config = runtime();
  delete config.telemetry;
  assert.equal(telemetryInterpreter(config), null);
  assert.throws(() => interpretTelemetry(config, fixture), /explicit runtime telemetry format/);
  assert.throws(
    () => interpretTelemetry({ ...runtime(), model: 'other' }, fixture),
    /model differs/,
  );
  assert.throws(() => interpretTelemetry(runtime(), Buffer.from([0xff, 0xfe])), /UTF-8/);
  assert.equal(interpretTelemetry(runtime(), fixture).clientTurns, 1);
});

test('token budget decisions preserve missing values and count cached input only once', () => {
  const summary = interpretTelemetry(runtime(), fixture);
  assert.deepEqual(nativeBudgetIssues(summary, { maxTokens: 120 }), []);
  assert.match(nativeBudgetIssues(summary, { maxTokens: 119 }).join(' '), /exceeds/);
  assert.deepEqual(nativeBudgetIssues({ usage: null }, { maxTokens: null }), []);
  assert.match(nativeBudgetIssues({ usage: null }, { maxTokens: 120 }).join(' '), /unavailable/);
});

test('linked and oversized native input uses the existing bounded file-security gate', async (t) => {
  const { root, config, journal } = await input(t);
  const linked = join(root, 'linked.jsonl');
  await link(journal, linked);
  const hostile = cli(root, ['trace', config, linked]);
  assert.equal(hostile.status, 5, hostile.stderr);
  assert.match(hostile.stderr, /link/i);
  const large = join(root, 'large.jsonl');
  await writeFile(large, Buffer.alloc(1024 * 1024 + 1, 65));
  await assert.rejects(inspectTrace(config, large), /limit|large|size/i);
});
