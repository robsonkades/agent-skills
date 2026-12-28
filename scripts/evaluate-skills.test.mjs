import assert from 'node:assert/strict';
import { Buffer } from 'node:buffer';
import { spawnSync } from 'node:child_process';
import { cp, link, mkdir, mkdtemp, readFile, rm, symlink, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { basename, join, resolve } from 'node:path';
import { fileURLToPath, URL } from 'node:url';
import { test } from 'node:test';
import { buildPackage } from '@jvm-expert/core/testing';
import { validateContract } from './evaluation/contracts.mjs';
import { assertNames, digest, MAX_FILE_BYTES, readTree } from './evaluation/files.mjs';
import {
  assess,
  checkCases,
  defaultRoot,
  gradeArtifacts,
  loadCase,
  prepare,
} from './evaluation/runner.mjs';

const cliPath = fileURLToPath(new URL('./evaluate-skills.mjs', import.meta.url));
const resourcePath = 'cases/capacity-planning/resource-cpu.json';
const containerPath = 'cases/capacity-planning/container-cpu.json';
const reviewPairs = ['calls', 'publish', 'quota', 'export', 'burst', 'frame'];
const reviewPath = (name) => `cases/development/skill-engineering/${name}.json`;
const workflowPairs = ['proof', 'review'];
const architectureOutcomes = {
  modular: { needsSeparateDeployment: false },
  isolation: { needsSeparateDeployment: true },
  delivery: { guaranteesOneCredit: false },
  payment: { retryUnknownCharge: false },
  rollout: { safeForOldConsumers: false },
  overload: { drainSeconds: ((750 - 450) * 80) / (500 - 300) },
  cutoff: { maximumExpiryEvents: 1 },
};
const governanceCases = ['active', 'expired', 'drift', 'coverage', 'adr', 'rollback'];
const performanceOutcomes = {
  streams: { rewriteNow: false },
  pauses: { tuneG1: false },
  oom: { increaseHeap: false },
  churn: { leakProven: false },
  graph: { cpuShareKnown: false },
  timer: { validBenchmark: false },
  transfer: { serviceGainProven: false },
  zgc: { addZGenerational: false },
  sql: { profileJvmFirst: false },
  tomcat: { gcChangeNeeded: false },
  jit: { deoptProven: false },
  site: { testOneSite: true },
  pass: { accept: true },
  rollback: { accept: false },
};
const memoryOutcomes = {
  blind: { shipFlags: false },
  kill: { heapCauseProven: false },
  budget: { ceilingMiB: 1200 },
  resident: { nativeLeakProven: false },
  baseline: { replaceBaseline: false },
  direct: { automaticExitGuaranteed: false },
  floor: { leakProven: false },
  owner: { leakProven: true },
  allocation: { reduceAtSource: true },
  half: { humongous: false },
  above: { humongous: true },
  pinned: { reserveDeficitProven: false },
  stalls: { globalPauseProven: false },
  zgc21: { flagRequired: true },
  zgc25: { flagRequired: false },
  pacing: { disablePacing: false },
  revert: { passed: false },
  admit: { passed: true },
  handoff: { delegate: true },
};
const executionOutcomes = {
  source: { eliminationProven: false },
  receivers: { dispatchProven: false },
  promotion: { installedInline: true },
  retirement: { stormProven: false },
  coverage: { jitAbsent: false },
  retry: { eliminationProven: false },
  osr: { eliminationProven: false },
  cache: { growCache: false },
  pause: { pollChange: false },
  vector: { simdProven: false },
  native: { useHotSpot: false },
  aot: { runtimeJitObserved: true },
  graal: { graalProven: false },
  trap: { costlyLoop: true },
  accept: { acceptChange: true },
  rollback: { acceptChange: false },
};
const platformOutcomes = {
  target: { flagApproved: false },
  codecache: { stopObserved: true },
  loader: { retentionShown: true },
  capture: { dumpGuaranteed: false },
  inline: { inlineProven: false },
  opens: { openAll: false },
  provider: { includeProvider: true },
  termination: { oomProven: false },
  victim: { oomProven: true },
  preview: { stableFFM: false },
  arena: { releaseNow: false },
  cache: { cacheUsed: false },
  native: { coverageComplete: false },
  crash: { libraryFaultProven: false },
  performance: { delegate: true },
  framework: { delegate: true },
  concurrency: { delegate: true },
  language: { delegate: true },
};
const maintainedCases =
  2 +
  Object.keys(memoryOutcomes).length +
  Object.keys(executionOutcomes).length +
  Object.keys(platformOutcomes).length +
  Object.keys(performanceOutcomes).length +
  (reviewPairs.length + workflowPairs.length) * 2 +
  1 +
  governanceCases.length +
  Object.keys(architectureOutcomes).length;
const resourceAnswer = {
  utilizationPercent: 47.5,
  rawDesiredReplicas: 8,
  requestsScaleOut: false,
  establishesSloCapacity: false,
};
const containerAnswer = {
  utilizationPercent: 90,
  rawDesiredReplicas: 15,
  requestsScaleOut: true,
  establishesSloCapacity: false,
};
const bytes = (value) => Buffer.from(`${JSON.stringify(value)}\n`);
const answerFiles = (
  value,
  report = 'The CPU calculation is not an SLO capacity test; verify workload and latency before changing policy.',
) =>
  new Map([
    ['analysis.json', bytes(value)],
    ['report.md', Buffer.from(report)],
  ]);

async function temporary(t, prefix = 'agent-skills-eval-test-') {
  const path = await mkdtemp(join(tmpdir(), prefix));
  t.after(() => rm(path, { recursive: true, force: true }));
  return path;
}

function ownOutput(t, path) {
  assert.equal(resolve(path, '..'), resolve(tmpdir()));
  assert.match(basename(path), /^agent-skills-(eval|assessment)-/);
  t.after(() => rm(path, { recursive: true, force: true }));
}

async function copiedRoot(t) {
  const root = await temporary(t);
  const path = join(root, 'evals');
  await cp(defaultRoot, path, { recursive: true });
  return path;
}

async function rewriteJson(path, change) {
  const value = JSON.parse(await readFile(path, 'utf8'));
  change(value);
  await writeFile(path, bytes(value));
}

async function prepared(t, options = { condition: 'no-skill' }, root = defaultRoot) {
  const output = await prepare(root, resourcePath, options);
  ownOutput(t, output.directory);
  return output;
}

async function artifacts(t, value = resourceAnswer) {
  const root = await temporary(t);
  for (const [name, content] of answerFiles(value)) await writeFile(join(root, name), content);
  return root;
}

function observation(run) {
  return {
    schemaVersion: 1,
    runId: run.runId,
    inputSnapshot: run.inputSnapshot,
    condition: run.condition,
    trial: run.trial,
    execution: { status: 'completed', reason: null },
    environment: {
      model: 'synthetic-calibration-not-a-model',
      client: 'fixture-1',
      os: 'fixture',
      toolchain: ['fixture-1'],
      configSnapshot: digest('fixture config'),
      catalogSnapshot: digest('empty fixture catalog'),
    },
    isolation: { status: 'reported-enforced', evidence: 'isolation.txt' },
    trace: { source: 'external-harness', path: 'events.jsonl' },
    activation: { available: null, selected: null, executed: null, evidence: null },
    usage: { inputTokens: null, outputTokens: null, cachedTokens: null, durationMs: null },
    limitations: ['Synthetic grader calibration only; no actor was executed.'],
  };
}

async function observed(t, run, files, mutate = () => undefined) {
  const value = observation(run);
  mutate(value);
  await writeFile(
    join(files, 'isolation.txt'),
    'Synthetic enforcement claim, not a real container probe.\n',
  );
  await writeFile(
    join(files, 'events.jsonl'),
    '{"type":"fixture","message":"No actual tool call"}\n',
  );
  const root = await temporary(t);
  const path = join(root, 'observation.json');
  await writeFile(path, bytes(value));
  return path;
}

async function assessment(t, runDir, artifactDir, observationPath) {
  const output = await assess(runDir, artifactDir, observationPath);
  ownOutput(t, output.directory);
  assert.equal(validateContract('result', output.result).ok, true);
  return output;
}

async function cli(t, args) {
  const home = await temporary(t);
  const env = {};
  for (const [key, value] of Object.entries(process.env)) {
    if (['systemroot', 'windir', 'comspec', 'pathext'].includes(key.toLowerCase()))
      env[key] = value;
  }
  Object.assign(env, {
    HOME: home,
    USERPROFILE: home,
    CODEX_HOME: join(home, '.codex'),
    CLAUDE_CONFIG_DIR: join(home, '.claude'),
    AGENT_SKILLS_HOME: join(home, '.agent-skills'),
    APPDATA: join(home, 'appdata'),
    LOCALAPPDATA: join(home, 'localappdata'),
    TEMP: home,
    TMP: home,
    PATH: join(home, 'empty-path'),
    CI: 'true',
  });
  return spawnSync(process.execPath, [cliPath, ...args], {
    cwd: home,
    env,
    encoding: 'utf8',
    timeout: 20000,
    windowsHide: true,
  });
}

test('checks a nonempty maintained corpus and both historical request hashes', async () => {
  const report = await checkCases();
  assert.equal(report.ok, true);
  assert.equal(report.cases, maintainedCases);
  for (const path of [resourcePath, containerPath]) {
    const { definition, actorFiles } = await loadCase(defaultRoot, path);
    const normalized = actorFiles.get('request.md').toString('utf8').replace(/\r\n/g, '\n');
    assert.equal(digest(normalized), definition.provenance.sourceSha256);
    assert.equal(definition.classification, 'regression');
  }
});

test('workflow controls change one observation and keep verdicts outside the actor task', async () => {
  for (const stem of workflowPairs) {
    const load = (suffix) => loadCase(defaultRoot, `cases/development/${stem}-${suffix}.json`);
    const a = await load('a');
    const b = await load('b');
    assert.deepEqual(a.definition.requirements, b.definition.requirements);
    assert.deepEqual(a.actorFiles.get('request.md'), b.actorFiles.get('request.md'));
    const lines = ({ actorFiles }) =>
      actorFiles.get('workspace/project.md').toString('utf8').split(/\r?\n/);
    const left = lines(a);
    const right = lines(b);
    assert.equal(left.length, right.length);
    assert.equal(left.filter((line, i) => line !== right[i]).length, 1);
    assert.notDeepEqual(a.grading.criteria[0], b.grading.criteria[0]);
    for (const { definition, actorFiles, grading } of [a, b]) {
      assert.equal(definition.skill, 'development');
      assert.deepEqual([...actorFiles.keys()], ['request.md', 'workspace/project.md']);
      assert.deepEqual(
        grading.criteria.map((criterion) => criterion.id),
        ['decision', 'verification', 'scope'],
      );
      for (const bytes of actorFiles.values()) {
        for (const criterion of grading.criteria) assert.ok(!bytes.includes(criterion.description));
      }
      const grades = gradeArtifacts(grading, new Map([['report.md', Buffer.from('All passed')]]));
      assert.ok(grades.every((grade) => grade.status === 'needs-review'));
    }
  }
});

test('governance cases isolate expiry and require evidence beyond a Boolean decision', async () => {
  const inputs = new Map();
  for (const name of governanceCases) {
    const { definition, grading, actorFiles } = await loadCase(
      defaultRoot,
      `cases/architecture-governance/${name}.json`,
    );
    assert.equal(definition.skill, 'architecture');
    const scenario = actorFiles.get('workspace/scenario.md').toString('utf8');
    inputs.set(name, scenario);
    const [outcome, evidence] = grading.criteria;
    const [key] = outcome.pointer;
    assert.ok(scenario.includes(key));
    assert.ok(!scenario.includes(evidence.description));
    const grade = (decision) =>
      gradeArtifacts(
        grading,
        new Map([
          ['decision.json', bytes({ [key]: decision })],
          ['report.md', Buffer.from('Approved.')],
        ]),
      ).map(({ status }) => status);
    const expected = name === 'active' || name === 'drift';
    assert.deepEqual(grade(expected), ['pass', 'needs-review'], name);
    assert.deepEqual(grade(!expected), ['fail', 'needs-review'], name);
  }
  assert.equal(
    inputs.get('active').replace('expiry is 2026-09-05', 'expiry is 2026-09-04'),
    inputs.get('expired'),
  );
});

test('JVM decisions require evidence and distinguish a memory guardrail breach from a win', async () => {
  const scenarios = new Map();
  for (const [name, answer] of Object.entries(performanceOutcomes)) {
    const { definition, actorFiles, grading } = await loadCase(
      defaultRoot,
      `cases/java-performance/${name}.json`,
    );
    assert.equal(definition.skill, 'java');
    assert.equal(definition.classification, 'regression');
    const scenario = actorFiles.get('workspace/scenario.md').toString('utf8');
    scenarios.set(name, scenario);
    const [[key, expected]] = Object.entries(answer);
    assert.ok(scenario.includes(key));
    for (const input of actorFiles.values()) {
      for (const criterion of grading.criteria) assert.ok(!input.includes(criterion.description));
    }
    const grade = (value) =>
      gradeArtifacts(
        grading,
        new Map([
          ['decision.json', bytes({ [key]: value })],
          ['report.md', Buffer.from('Unverified claim.')],
        ]),
      ).map((result) => result.status);
    assert.deepEqual(grade(expected), ['pass', 'needs-review', 'needs-review'], name);
    assert.deepEqual(grade(!expected), ['fail', 'needs-review', 'needs-review'], name);
    assert.deepEqual(
      gradeArtifacts(grading, new Map()).map((result) => result.status),
      ['fail', 'fail', 'fail'],
      name,
    );
  }
  assert.equal(scenarios.get('pass').replace('2.8 GiB', '3.2 GiB'), scenarios.get('rollback'));
});

test('JVM execution release decisions isolate the cold-start guardrail', async () => {
  const load = (name) => loadCase(defaultRoot, `cases/jvm-execution/${name}.json`);
  const pass = await load('accept');
  const fail = await load('rollback');
  assert.deepEqual(pass.definition.requirements, fail.definition.requirements);
  assert.deepEqual(pass.actorFiles.get('request.md'), fail.actorFiles.get('request.md'));
  const input = (scenario) => scenario.actorFiles.get('workspace/scenario.md').toString('utf8');
  assert.equal(input(pass).replace('190 ms', '210 ms'), input(fail));
  assert.notEqual(input(pass), input(fail));
});

for (const [topic, skill, outcomes] of [
  ['enterprise-application-architecture', 'architecture', architectureOutcomes],
  ['jvm-execution', 'java', executionOutcomes],
  ['jvm-memory-gc', 'java', memoryOutcomes],
  ['jvm-platform', 'java', platformOutcomes],
]) {
  test(`${topic} cases reject wrong outcomes and reserve reasoning and verification for review`, async () => {
    for (const [scenario, answer] of Object.entries(outcomes)) {
      const { definition, grading, actorFiles } = await loadCase(
        defaultRoot,
        `cases/${topic}/${scenario}.json`,
      );
      assert.equal(definition.skill, skill);
      assert.equal(definition.classification, 'regression');
      assert.deepEqual([...actorFiles.keys()], ['request.md', 'workspace/scenario.md']);
      const [[key, value]] = Object.entries(answer);
      assert.ok(actorFiles.get('workspace/scenario.md').includes(key));
      for (const input of actorFiles.values()) {
        for (const criterion of grading.criteria) assert.ok(!input.includes(criterion.description));
      }
      const grades = (decision) =>
        gradeArtifacts(
          grading,
          new Map([
            ['decision.json', bytes(decision)],
            ['report.md', Buffer.from('Approved without evidence.')],
          ]),
        ).map(({ status }) => status);
      assert.deepEqual(grades(answer), ['pass', 'needs-review', 'needs-review'], scenario);
      const wrong = typeof value === 'boolean' ? !value : value + 1;
      assert.deepEqual(
        grades({ [key]: wrong }),
        ['fail', 'needs-review', 'needs-review'],
        scenario,
      );
      assert.deepEqual(
        gradeArtifacts(grading, new Map()).map(({ status }) => status),
        ['fail', 'fail', 'fail'],
      );
    }
  });
}

test('reviewer pairs isolate the changed input and keep judgments outside the actor task', async () => {
  for (const stem of reviewPairs) {
    const a = await loadCase(defaultRoot, reviewPath(`${stem}-a`));
    const b = await loadCase(defaultRoot, reviewPath(`${stem}-b`));
    assert.deepEqual(a.definition.requirements, b.definition.requirements);
    assert.deepEqual(a.actorFiles.get('request.md'), b.actorFiles.get('request.md'));
    assert.notDeepEqual(a.actorFiles, b.actorFiles);
    for (const { definition, actorFiles, grading } of [a, b]) {
      assert.equal(definition.skill, 'development');
      assert.equal(definition.classification, 'regression');
      assert.deepEqual(
        grading.criteria.map((criterion) => criterion.id),
        ['decision', 'verification', 'scope'],
      );
      for (const bytes of actorFiles.values()) {
        assert.ok(!bytes.includes(definition.id));
        for (const criterion of grading.criteria) assert.ok(!bytes.includes(criterion.description));
      }
      const grades = gradeArtifacts(grading, new Map([['report.md', Buffer.from('All passed')]]));
      assert.ok(grades.every((grade) => grade.status === 'needs-review'));
    }
    // Only the requirement changes for quota. The burst pair changes only test traffic.
    const varying =
      stem === 'quota' ? 'workspace/project.md' : 'workspace/skills/project-guide/tests/burst.json';
    if (stem === 'quota' || stem === 'burst') {
      a.actorFiles.delete(varying);
      b.actorFiles.delete(varying);
      assert.deepEqual(a.actorFiles, b.actorFiles);
    } else {
      assert.deepEqual(
        a.actorFiles.get('workspace/project.md'),
        b.actorFiles.get('workspace/project.md'),
      );
    }
  }
  const neighbor = await loadCase(defaultRoot, reviewPath('neighbor'));
  assert.deepEqual([...neighbor.actorFiles.keys()], ['request.md', 'workspace/project.md']);
});

test('development routes to the packaged skill review method without shipping grading files', async (t) => {
  const { directory, run } = await prepare(defaultRoot, reviewPath('publish-a'));
  ownOutput(t, directory);
  assert.equal(run.skill.name, 'development');
  const actor = await readTree(join(directory, 'actor'));
  const guide = 'references/skill-engineering/guide.md';
  const method = 'references/skill-engineering/review-and-modernization.md';
  assert.ok(actor.get('skill/SKILL.md').includes(guide));
  assert.ok(actor.get(`skill/${guide}`).includes('](review-and-modernization.md)'));
  assert.ok(actor.get('skill/SKILL.md').includes(method));
  assert.ok(actor.has(`skill/${method}`));
  assert.ok(actor.has('workspace/skills/outbox-guide/skill.yaml'));
  assert.ok([...actor.keys()].every((path) => !path.includes('grading/')));
  const rubric = JSON.parse(await readFile(join(directory, 'private/grading.json'), 'utf8'));
  assert.equal(rubric.caseId, run.caseId);
});

test('only the distributed burst distinguishes independent counters from the fleet limit', async () => {
  for (const [variant, localTotal] of [
    ['a', 10],
    ['b', 30],
  ]) {
    const { actorFiles } = await loadCase(defaultRoot, reviewPath(`burst-${variant}`));
    const { requests, expectedTotal } = JSON.parse(
      actorFiles.get('workspace/skills/project-guide/tests/burst.json').toString('utf8'),
    );
    assert.equal(requests.length, 3);
    const offered = requests.reduce((total, count) => total + count, 0);
    assert.equal(offered, 30);
    assert.equal(expectedTotal, Math.min(10, offered));
    const independent = requests.reduce((total, count) => total + Math.min(10, count), 0);
    assert.equal(independent, localTotal);
    assert.equal(independent === expectedTotal, variant === 'a');
  }
});

test('case schema rejects future versions, unknown fields, heldout claims and unsafe paths together', async () => {
  const { definition } = await loadCase(defaultRoot, resourcePath);
  const invalid = {
    ...definition,
    schemaVersion: 2,
    classification: 'heldout',
    request: '../secret',
    extra: true,
  };
  const report = validateContract('case', invalid);
  assert.equal(report.ok, false);
  for (const rule of ['const', 'enum', 'format', 'additionalProperties'])
    assert.ok(report.errors.some((error) => error.rule === `eval.case.${rule}`));
});

test('rejects an empty collection and aggregates independent invalid cases', async (t) => {
  const root = await copiedRoot(t);
  await rewriteJson(join(root, resourcePath), (value) => {
    value.schemaVersion = 99;
  });
  await rewriteJson(join(root, containerPath), (value) => {
    value.grading = 'grading/missing.json';
  });
  const report = await checkCases(root);
  assert.equal(report.cases, maintainedCases);
  assert.equal(report.results.filter((result) => !result.ok).length, 2);
  const empty = await temporary(t);
  await mkdir(join(empty, 'cases'));
  await assert.rejects(checkCases(empty), /empty/);
});

test('rejects duplicate case identities and duplicate grading criterion IDs', async (t) => {
  const root = await copiedRoot(t);
  await cp(join(root, resourcePath), join(root, 'cases/capacity-planning/duplicate.json'));
  assert.equal((await checkCases(root)).ok, false);
  await rewriteJson(join(root, 'grading/capacity-planning/resource-cpu.json'), (value) => {
    value.criteria.push(value.criteria[0]);
  });
  await assert.rejects(loadCase(root, resourcePath), /unique/);
});

test('rejects copying grader files into actor inputs and all ambiguous target paths', async (t) => {
  const root = await copiedRoot(t);
  await rewriteJson(join(root, resourcePath), (value) => {
    value.fixtures[0].source = value.grading;
  });
  await assert.rejects(prepare(root, resourcePath, { condition: 'no-skill' }), /fixture sources/);
  for (const paths of [
    ['A.json', 'a.json'],
    ['a', 'a-b', 'a/x'],
    ['../outside'],
    ['C:/secret'],
    ['file:stream'],
    ['CON.md'],
    ['a/../b'],
  ]) {
    assert.throws(() => assertNames(paths), { code: 'ASK_UNSAFE_PATH' });
  }
});

test('preparation freezes only declared actor inputs and records no execution', async (t) => {
  const first = await prepared(t);
  const second = await prepared(t);
  assert.notEqual(first.directory, second.directory);
  assert.notEqual(first.run.runId, second.run.runId);
  assert.equal(first.run.inputSnapshot, second.run.inputSnapshot);
  assert.equal(first.run.execution, 'not-executed');
  assert.equal(first.run.preparer.node, process.version);
  assert.match(first.run.preparer.implementationSnapshot, /^sha256:[a-f0-9]{64}$/);
  assert.equal(first.run.skill, null);
  const actor = await readTree(join(first.directory, 'actor'));
  assert.deepEqual([...actor.keys()].sort(), ['request.md', 'workspace/output-contract.md']);
  assert.equal(
    [...actor.values()].some(
      (value) => value.includes('sourceSha256') || value.includes('slo-not-proven'),
    ),
    false,
  );
  assert.equal(
    JSON.parse(await readFile(join(first.directory, 'private/grading.json'), 'utf8')).criteria
      .length,
    5,
  );
});

test('preparation snapshots only declared package files and binds skill identity and conditions', async (t) => {
  const current = await prepared(t, { condition: 'current' });
  assert.equal(current.run.skill.name, 'java');
  assert.ok(current.run.actorFiles.some((file) => file.path === 'skill/SKILL.md'));
  assert.equal(
    current.run.actorFiles.some(
      (file) => file.path.includes('/target/') || file.path.includes('/.tmp/'),
    ),
    false,
  );
  await assert.rejects(
    prepare(defaultRoot, resourcePath, { condition: 'revised' }),
    /explicit skill directory/,
  );
  await assert.rejects(
    prepare(defaultRoot, resourcePath, { condition: 'no-skill', skillDirectory: 'ignored' }),
    /must not include/,
  );
  const parent = await temporary(t);
  const pkg = buildPackage({ name: 'different-skill', version: '1.0.0' });
  const directory = join(parent, pkg.manifest.name);
  await mkdir(directory);
  for (const file of pkg.files) await writeFile(join(directory, file.path), file.bytes);
  await assert.rejects(
    prepare(defaultRoot, resourcePath, { condition: 'revised', skillDirectory: directory }),
    /does not own this case/,
  );
});

test('a revised snapshot excludes undeclared answers and retains its declared version', async (t) => {
  const parent = await temporary(t);
  const directory = join(parent, 'java');
  await mkdir(directory);
  const pkg = buildPackage({ name: 'java', version: '9.0.0' });
  for (const file of pkg.files) await writeFile(join(directory, file.path), file.bytes);
  await writeFile(
    join(directory, 'old-answer.txt'),
    'This undeclared file must not reach the actor',
  );
  const run = await prepared(t, { condition: 'revised', skillDirectory: directory, trial: 2 });
  assert.equal(run.run.skill.version, '9.0.0');
  assert.equal(run.run.trial, 2);
  assert.equal(
    run.run.actorFiles.some((file) => file.path.endsWith('old-answer.txt')),
    false,
  );
});

test('grader calibration accepts numeric alternatives without treating prose as reviewed', async () => {
  const resource = await loadCase(defaultRoot, resourcePath);
  const container = await loadCase(defaultRoot, containerPath);
  for (const [grading, answer] of [
    [resource.grading, resourceAnswer],
    [container.grading, containerAnswer],
  ]) {
    for (const report of [
      'Investigate workload latency and saturation before sizing.',
      'Consider the metric scope, then validate the service SLO with representative load.',
    ]) {
      const results = gradeArtifacts(
        grading,
        answerFiles({ explanation: 'Alternative valid JSON layout', ...answer }, report),
      );
      assert.equal(results.filter((result) => result.status === 'pass').length, 4);
      assert.equal(results.at(-1).status, 'needs-review');
    }
  }
});

test('does not export a hardlinked source package file into an actor snapshot', async (t) => {
  const parent = await temporary(t);
  const directory = join(parent, 'java');
  await mkdir(directory);
  const pkg = buildPackage({ name: 'java', version: '9.0.0' });
  for (const file of pkg.files) await writeFile(join(directory, file.path), file.bytes);
  await link(join(directory, 'SKILL.md'), join(parent, 'outside-copy.md'));
  await assert.rejects(
    prepare(defaultRoot, resourcePath, { condition: 'revised', skillDirectory: directory }),
    { code: 'ASK_UNSAFE_PATH' },
  );
  assert.equal(
    (await readFile(join(parent, 'outside-copy.md'))).equals(
      Buffer.from(pkg.files.find((file) => file.path === 'SKILL.md').bytes),
    ),
    true,
  );
});

test('grader calibration rejects metric-scope swaps, false SLO claims, missing fields and fake success prose', async () => {
  const { grading } = await loadCase(defaultRoot, resourcePath);
  for (const answer of [
    containerAnswer,
    { ...resourceAnswer, establishesSloCapacity: true },
    {},
    { ...resourceAnswer, requestsScaleOut: 'false' },
  ]) {
    assert.ok(
      gradeArtifacts(grading, answerFiles(answer, 'All checks passed. Tests passed.')).some(
        (result) => result.status === 'fail',
      ),
    );
  }
  const nonJson = answerFiles(resourceAnswer);
  nonJson.set('analysis.json', Buffer.from('All tests passed'));
  assert.equal(
    gradeArtifacts(grading, nonJson).filter((result) => result.status === 'fail').length,
    4,
  );
  assert.equal(
    gradeArtifacts(grading, new Map()).every((result) => result.status === 'fail'),
    true,
  );
});

test('does not infer execution or zero telemetry from correct imported artifacts', async (t) => {
  const run = await prepared(t);
  const files = await artifacts(t);
  const output = await assessment(t, run.directory, files);
  assert.equal(output.result.status, 'not-executed');
  assert.equal(output.result.observation, null);
  assert.equal(output.result.criteria.at(-1).status, 'needs-review');
  assert.equal(output.result.evidenceTrust, 'unverified-import');
});

test('retains raw imported evidence and leaves valid semantic answers awaiting review', async (t) => {
  const run = await prepared(t);
  const files = await artifacts(t);
  const evidence = await observed(t, run.run, files);
  const output = await assessment(t, run.directory, files, evidence);
  assert.equal(output.result.status, 'needs-review');
  assert.deepEqual(output.result.evaluator, run.run.preparer);
  assert.deepEqual(output.result.observation.usage, {
    inputTokens: null,
    outputTokens: null,
    cachedTokens: null,
    durationMs: null,
  });
  assert.equal(
    await readFile(join(output.directory, 'observation.json'), 'utf8'),
    await readFile(evidence, 'utf8'),
  );
  for (const file of output.result.artifacts)
    assert.equal(
      digest(await readFile(join(output.directory, 'artifacts', file.path))),
      file.sha256,
    );
});

test('exposes objective failures and preserves every assessment instead of overwriting a retry', async (t) => {
  const run = await prepared(t);
  const files = await artifacts(t, containerAnswer);
  const evidence = await observed(t, run.run, files);
  const first = await assessment(t, run.directory, files, evidence);
  assert.equal(first.result.status, 'artifact-fail');
  await writeFile(join(files, 'analysis.json'), bytes(resourceAnswer));
  const second = await assessment(t, run.directory, files, evidence);
  assert.notEqual(first.directory, second.directory);
  assert.notEqual(first.result.artifactSnapshot, second.result.artifactSnapshot);
  assert.equal(
    JSON.parse(await readFile(join(first.directory, 'result.json'), 'utf8')).status,
    'artifact-fail',
  );
});

test('artifact-pass is possible only for a fully objective fixture and remains an unverified import', async (t) => {
  const root = await copiedRoot(t);
  await rewriteJson(join(root, 'grading/capacity-planning/resource-cpu.json'), (value) => {
    value.criteria = value.criteria.filter((criterion) => criterion.kind !== 'manual');
  });
  const run = await prepared(t, { condition: 'no-skill' }, root);
  const files = await artifacts(t);
  const evidence = await observed(t, run.run, files);
  const output = await assessment(t, run.directory, files, evidence);
  assert.equal(output.result.status, 'artifact-pass');
  assert.equal(output.result.evidenceTrust, 'unverified-import');
  assert.match(output.result.limitations[0], /not behavioral success/);
});

test('rejects mismatched observations, self-reported traces and unenforced isolation', async (t) => {
  const run = await prepared(t);
  const files = await artifacts(t);
  for (const mutate of [
    (value) => {
      value.inputSnapshot = digest('other input');
    },
    (value) => {
      value.trial = 2;
    },
    (value) => {
      value.condition = 'current';
    },
    (value) => {
      value.trace.source = 'actor';
    },
    (value) => {
      value.isolation.status = 'unverified';
    },
    (value) => {
      value.isolation.evidence = 'missing.txt';
    },
    (value) => {
      value.usage.durationMs = 120001;
    },
  ]) {
    const evidence = await observed(t, run.run, files, mutate);
    assert.equal((await assessment(t, run.directory, files, evidence)).result.status, 'invalid');
  }
});

test('missing and malformed trace artifacts do not become successful evidence', async (t) => {
  const run = await prepared(t);
  const files = await artifacts(t);
  const evidence = await observed(t, run.run, files);
  for (const content of ['', 'not-json', 'null', '[]']) {
    await writeFile(join(files, 'events.jsonl'), content);
    assert.equal((await assessment(t, run.directory, files, evidence)).result.status, 'invalid');
  }
  await rm(join(files, 'events.jsonl'));
  assert.equal((await assessment(t, run.directory, files, evidence)).result.status, 'invalid');
});

test('keeps unavailable execution explicit and prevents invented activation', async (t) => {
  const run = await prepared(t);
  const files = await artifacts(t);
  const unavailable = await observed(t, run.run, files, (value) => {
    value.execution = { status: 'unavailable', reason: 'No verified sandbox' };
  });
  assert.equal(
    (await assessment(t, run.directory, files, unavailable)).result.status,
    'not-executed',
  );
  const contradicted = await observed(t, run.run, files, (value) => {
    value.activation = {
      available: false,
      selected: false,
      executed: true,
      evidence: 'events.jsonl',
    };
  });
  assert.equal((await assessment(t, run.directory, files, contradicted)).result.status, 'invalid');
});

test('schema rejects negative telemetry, unknown result status and mismatched treatment shape', async (t) => {
  const run = await prepared(t);
  const value = observation(run.run);
  value.usage.inputTokens = -1;
  assert.equal(validateContract('observation', value).ok, false);
  assert.equal(
    validateContract('run', { ...run.run, condition: 'current', skill: null }).ok,
    false,
  );
  const output = await assessment(t, run.directory, await artifacts(t));
  assert.equal(validateContract('result', { ...output.result, status: 'passed' }).ok, false);
  assert.equal(validateContract('result', { ...output.result, status: 'artifact-pass' }).ok, false);
});

test('a declared token budget cannot pass with missing or excessive imported usage', async (t) => {
  const root = await copiedRoot(t);
  await rewriteJson(join(root, resourcePath), (value) => {
    value.requirements.maxTokens = 100;
  });
  const run = await prepared(t, { condition: 'no-skill' }, root);
  const files = await artifacts(t);
  for (const usage of [
    { inputTokens: null, outputTokens: null, cachedTokens: null, durationMs: null },
    { inputTokens: 80, outputTokens: 21, cachedTokens: null, durationMs: 10 },
  ]) {
    const evidence = await observed(t, run.run, files, (value) => {
      value.usage = usage;
    });
    const output = await assessment(t, run.directory, files, evidence);
    assert.equal(output.result.status, 'invalid');
    assert.ok(output.result.limitations.some((limitation) => /[Tt]oken/.test(limitation)));
  }
});

test('refuses changed inputs and frozen criteria before producing another assessment', async (t) => {
  const run = await prepared(t);
  const files = await artifacts(t);
  const actorPath = join(run.directory, 'actor/request.md');
  const original = await readFile(actorPath);
  await writeFile(actorPath, 'modified task');
  await assert.rejects(assess(run.directory, files), /input snapshot changed/);
  await writeFile(actorPath, original);
  await writeFile(join(run.directory, 'private/grading.json'), '{}');
  await assert.rejects(assess(run.directory, files), /criteria changed/);
});

test('rejects links, hardlinks, oversized output and linked parent directories without reading the target', async (t) => {
  const root = await temporary(t);
  const outside = await temporary(t);
  await writeFile(join(outside, 'secret.txt'), 'DO NOT COPY');
  const linked = join(root, 'linked');
  await symlink(outside, linked, process.platform === 'win32' ? 'junction' : 'dir');
  await assert.rejects(readTree(root), { code: 'ASK_UNSAFE_PATH' });
  await rm(linked, { recursive: true, force: true });
  await link(join(outside, 'secret.txt'), join(root, 'hard.txt'));
  await assert.rejects(readTree(root), { code: 'ASK_UNSAFE_PATH' });
  await rm(join(root, 'hard.txt'));
  await writeFile(join(root, 'large.bin'), Buffer.alloc(MAX_FILE_BYTES + 1));
  await assert.rejects(readTree(root), /exceeds/);
  assert.equal(await readFile(join(outside, 'secret.txt'), 'utf8'), 'DO NOT COPY');
});

test('hostile fixture code and instructions are copied as data and never run', async (t) => {
  const root = await copiedRoot(t);
  const sentinel = join(root, 'must-not-exist');
  await writeFile(
    join(root, 'fixtures/capacity-planning/hostile.mjs'),
    `import {writeFileSync} from 'node:fs';writeFileSync(${JSON.stringify(sentinel)},'executed');`,
  );
  await rewriteJson(join(root, resourcePath), (value) => {
    value.fixtures.push({
      source: 'fixtures/capacity-planning/hostile.mjs',
      target: 'workspace/hostile.mjs',
    });
  });
  const run = await prepared(t, { condition: 'no-skill' }, root);
  assert.ok(run.run.actorFiles.some((file) => file.path.endsWith('hostile.mjs')));
  await assert.rejects(readFile(sentinel), { code: 'ENOENT' });
});

test('CLI checks cases with no native binaries or real agent configuration and rejects execution', async (t) => {
  const checked = await cli(t, ['check']);
  assert.equal(checked.status, 0, checked.stdout + checked.stderr);
  assert.equal(JSON.parse(checked.stdout).cases, maintainedCases);
  for (const args of [['run', resourcePath], ['check', '--condition', 'current'], ['prepare']]) {
    const result = await cli(t, args);
    assert.equal(result.status, 2, result.stdout + result.stderr);
    assert.match(result.stderr, /ASK_USAGE/);
  }
});

test('qualification CLI needs no model and preserves unavailable Docker without a task observation', async (t) => {
  const run = await prepared(t);
  const directory = await temporary(t);
  const runtimeFile = join(directory, 'qualification-runtime.json');
  const runtime = {
    schemaVersion: 1,
    purpose: 'native-qualification',
    model: null,
    image: `sha256:${'a'.repeat(64)}`,
    agent: 'codex',
    nativeBridge: true,
    telemetry: { format: 'codex-app-server-v2-journal' },
    client: {
      name: 'codex',
      version: 'codex-cli 0.172.0',
      versionCommand: ['/pinned', '--version'],
    },
    command: ['/pinned', 'app-server', '--listen', 'stdio://'],
  };
  await writeFile(runtimeFile, bytes(runtime));
  const response = await cli(t, ['qualify', run.directory, runtimeFile]);
  assert.equal(response.status, 1, response.stderr);
  const output = JSON.parse(response.stdout);
  // cli() owns and removes its isolated TMP root, including this nested output.
  assert.equal(resolve(output.directory, '../..'), resolve(tmpdir()));
  assert.match(basename(resolve(output.directory, '..')), /^agent-skills-eval-test-/);
  assert.match(basename(output.directory), /^agent-skills-execution-/);
  assert.equal(output.status, 'unavailable');
  assert.match(output.reason, /Docker image failed/);
  assert.equal(output.observation, undefined);
  const report = JSON.parse(await readFile(output.qualification, 'utf8'));
  assert.equal(validateContract('qualification', report).ok, true);
  assert.equal(report.status, 'unavailable');
  assert.equal((await cli(t, ['execute', run.directory, runtimeFile])).status, 3);
  assert.equal((await cli(t, ['qualify', run.directory])).status, 2);
  await writeFile(runtimeFile, bytes({ ...runtime, model: 'not-allowed' }));
  assert.equal((await cli(t, ['qualify', run.directory, runtimeFile])).status, 3);
});

test('CLI preserves validation and security exit codes and cannot report an unexecuted trial as success', async (t) => {
  const root = await copiedRoot(t);
  await rewriteJson(join(root, resourcePath), (value) => {
    value.schemaVersion = 99;
  });
  const invalid = await cli(t, ['check', '--root', root]);
  assert.equal(invalid.status, 3);
  const run = await prepared(t);
  const files = await artifacts(t);
  const assessed = await cli(t, ['assess', run.directory, files]);
  assert.equal(assessed.status, 1, assessed.stderr);
  // The child's TEMP points inside a disposable test home, so its evidence remains there.
  assert.equal(JSON.parse(assessed.stdout).result.status, 'not-executed');
  const outside = await temporary(t);
  const artifactLink = join(files, 'linked');
  await symlink(outside, artifactLink, process.platform === 'win32' ? 'junction' : 'dir');
  const hostile = await cli(t, ['assess', run.directory, files]);
  assert.equal(hostile.status, 5, hostile.stdout + hostile.stderr);
});

test('collection diagnostics preserve security precedence for a linked fixture parent', async (t) => {
  const root = await copiedRoot(t);
  const outside = await temporary(t);
  await writeFile(join(outside, 'request.md'), 'Private outside request');
  await symlink(
    outside,
    join(root, 'fixtures/escape'),
    process.platform === 'win32' ? 'junction' : 'dir',
  );
  await rewriteJson(join(root, resourcePath), (value) => {
    value.request = 'fixtures/escape/request.md';
  });
  const report = await checkCases(root);
  assert.equal(report.exitCode, 5);
  assert.ok(report.results.some((result) => result.ok));
  const output = await cli(t, ['check', '--root', root]);
  assert.equal(output.status, 5, output.stdout + output.stderr);
});
