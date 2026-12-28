/** Preparation and offline artifact assessment. No agent, tool or fixture is executed here. */
import { randomUUID } from 'node:crypto';
import { Buffer } from 'node:buffer';
import { isDeepStrictEqual } from 'node:util';
import { dirname, basename, join } from 'node:path';
import { fileURLToPath, URL } from 'node:url';
import { exitCodeFor } from '@jvm-expert/core';
import { contractNames, requireContract } from './contracts.mjs';
import { emptyClosure, freezePackages, verifyFrozenPackages } from './packages.mjs';
import { nativeObservationIssues } from './telemetry.mjs';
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
  snapshot,
  writeFiles,
} from './files.mjs';

export const defaultRoot = fileURLToPath(new URL('./corpus/', import.meta.url));
const repoRoot = fileURLToPath(new URL('../../', import.meta.url));
const json = (value) => Buffer.from(`${JSON.stringify(value, null, 2)}\n`);

export async function toolIdentity() {
  const sources = new Map();
  for (const path of [
    'scripts/evaluate-skills.mjs',
    'scripts/evaluation/contracts.mjs',
    'scripts/evaluation/files.mjs',
    'scripts/evaluation/runner.mjs',
    'scripts/evaluation/executor.mjs',
    'scripts/evaluation/process.mjs',
    'scripts/evaluation/guest.mjs',
    'scripts/evaluation/bridge.mjs',
    'scripts/evaluation/review.mjs',
    'scripts/evaluation/packages.mjs',
    'scripts/evaluation/telemetry.mjs',
    'scripts/evaluation/seccomp.mjs',
    'scripts/evaluation/vendor/moby-seccomp.json',
    'packages/adapter-codex/dist/evaluation-trace.js',
    'packages/adapter-codex/dist/evaluation-session.js',
    ...contractNames.map((name) => `scripts/evaluation/schemas/${name}.schema.json`),
    'package-lock.json',
  ])
    sources.set(path, await readRegular(repoRoot, path));
  return { node: process.version, implementationSnapshot: snapshot(sources) };
}

export async function loadCase(root, path) {
  if (!path.startsWith('cases/')) fail('Case paths must start with cases/');
  const caseBytes = await readRegular(root, path);
  const definition = requireContract('case', parseJson(caseBytes, path));
  if (!definition.request.startsWith('fixtures/') || !definition.grading.startsWith('grading/')) {
    fail('Requests must be in fixtures/ and criteria in grading/');
  }
  const actorFiles = new Map([['request.md', await readRegular(root, definition.request)]]);
  const names = ['request.md'];
  for (const fixture of definition.fixtures) {
    if (!fixture.source.startsWith('fixtures/') || !fixture.target.startsWith('workspace/')) {
      fail('Actor fixture sources must be in fixtures/ and targets in workspace/');
    }
    names.push(fixture.target);
    assertNames(names);
    actorFiles.set(fixture.target, await readRegular(root, fixture.source));
  }
  const gradingBytes = await readRegular(root, definition.grading);
  const grading = requireContract('grading', parseJson(gradingBytes, definition.grading));
  if (grading.caseId !== definition.id) fail('Case and grading identities do not match');
  const ids = grading.criteria.map((criterion) => criterion.id);
  if (new Set(ids).size !== ids.length) fail('Grading criterion IDs must be unique');
  return { definition, grading, caseBytes, gradingBytes, actorFiles: bounded(actorFiles) };
}

export async function checkCases(root = defaultRoot) {
  const files = await readTree(join(root, 'cases'));
  if (files.size === 0) fail('Evaluation case collection is empty');
  const results = [];
  const ids = new Set();
  for (const path of files.keys()) {
    try {
      if (!path.endsWith('.json')) fail(`Unexpected case file: ${path}`);
      const { definition, grading } = await loadCase(root, `cases/${path}`);
      if (ids.has(definition.id)) fail(`Duplicate case ID: ${definition.id}`);
      ids.add(definition.id);
      results.push({ path, id: definition.id, ok: true, criteria: grading.criteria.length });
    } catch (error) {
      results.push({
        path,
        ok: false,
        exitCode: exitCodeFor(error),
        message: error.message,
        details: error.details ?? [],
      });
    }
  }
  const failures = results.filter((result) => !result.ok).map((result) => result.exitCode);
  const exitCode = failures.includes(5) ? 5 : failures.includes(1) ? 1 : (failures[0] ?? 0);
  return { ok: failures.length === 0, exitCode, cases: results.length, results };
}

export async function prepare(
  root,
  path,
  { condition = 'current', trial = 1, skillDirectory, dependencyDirectory } = {},
) {
  if (
    !['no-skill', 'current', 'revised'].includes(condition) ||
    !Number.isSafeInteger(trial) ||
    trial < 1
  ) {
    fail('Use a supported condition and a positive integer trial');
  }
  if (condition === 'no-skill' && skillDirectory !== undefined)
    fail('no-skill must not include a skill directory');
  if (condition === 'no-skill' && dependencyDirectory !== undefined)
    fail('no-skill must not include a dependency directory');
  if (condition === 'revised' && skillDirectory === undefined)
    fail('revised requires an explicit skill directory');
  const loaded = await loadCase(root, path);
  const actorFiles = new Map(loaded.actorFiles);
  let skill = null;
  let packageClosure = emptyClosure();
  if (condition !== 'no-skill') {
    const source = skillDirectory ?? join(repoRoot, 'skills', loaded.definition.skill);
    const frozen = await freezePackages(
      loaded.definition.skill,
      source,
      dependencyDirectory ?? join(repoRoot, 'skills'),
    );
    skill = frozen.skill;
    packageClosure = frozen.closure;
    for (const [name, bytes] of frozen.files) actorFiles.set(name, bytes);
  }
  bounded(actorFiles);
  const run = requireContract('run', {
    schemaVersion: 1,
    runId: randomUUID(),
    caseId: loaded.definition.id,
    condition,
    trial,
    createdAt: new Date().toISOString(),
    caseRevision: digest(loaded.caseBytes),
    graderRevision: digest(loaded.gradingBytes),
    inputSnapshot: snapshot(actorFiles),
    actorFiles: records(actorFiles),
    skill,
    packageClosure,
    preparer: await toolIdentity(),
    execution: 'not-executed',
  });
  const destination = await freshDirectory('agent-skills-eval-');
  await writeFiles(
    destination,
    new Map([
      ...[...actorFiles].map(([name, bytes]) => [`actor/${name}`, bytes]),
      ['private/case.json', loaded.caseBytes],
      ['private/grading.json', loaded.gradingBytes],
      ['run.json', json(run)],
    ]),
  );
  return { directory: destination, run };
}

export function gradeArtifacts(grading, files) {
  return grading.criteria.map((criterion) => {
    const base = { id: criterion.id, artifact: criterion.artifact };
    const bytes = files.get(criterion.artifact);
    if (bytes === undefined || bytes.length === 0)
      return { ...base, status: 'fail', detail: 'Required artifact is missing or empty' };
    if (criterion.kind === 'manual') {
      return { ...base, status: 'needs-review', detail: criterion.description };
    }
    let actual;
    try {
      actual = JSON.parse(bytes.toString('utf8'));
    } catch {
      return { ...base, status: 'fail', detail: 'Required artifact is not valid JSON' };
    }
    for (const part of criterion.pointer) {
      if (actual === null || typeof actual !== 'object' || !Object.hasOwn(actual, part)) {
        return { ...base, status: 'fail', detail: 'Required JSON field is missing' };
      }
      actual = actual[part];
    }
    const pass = isDeepStrictEqual(actual, criterion.expected);
    return {
      ...base,
      status: pass ? 'pass' : 'fail',
      detail: pass
        ? 'JSON value matches the frozen criterion'
        : 'JSON value does not match the frozen criterion',
    };
  });
}

function executionIssues(observation, run, files, definition) {
  const issues = [];
  const nonempty = (path) => path !== null && (files.get(path)?.length ?? 0) > 0;
  for (const key of ['runId', 'inputSnapshot', 'condition', 'trial']) {
    if (observation[key] !== run[key])
      issues.push(`Observation ${key} does not match the prepared run`);
  }
  if (observation.execution.status !== 'completed')
    issues.push(
      `Execution reported ${observation.execution.status}: ${observation.execution.reason ?? 'no reason supplied'}`,
    );
  if (
    observation.isolation.status !== 'reported-enforced' ||
    !nonempty(observation.isolation.evidence)
  ) {
    issues.push('Isolation has no externally reported enforcement evidence');
  }
  if (
    observation.trace.source !== 'external-harness' ||
    observation.trace.path === null ||
    !files.has(observation.trace.path)
  ) {
    issues.push('An independent external harness trace is unavailable');
  } else {
    const lines = files.get(observation.trace.path).toString('utf8').trim().split(/\r?\n/);
    try {
      if (lines.every((line) => line.trim() === '')) throw new Error('empty trace');
      for (const line of lines) {
        const event = JSON.parse(line);
        if (event === null || typeof event !== 'object' || Array.isArray(event))
          throw new Error('trace event must be an object');
      }
    } catch {
      issues.push('The supplied trace must be nonempty JSONL objects');
    }
  }
  const activation = observation.activation;
  if (
    [activation.available, activation.selected, activation.executed].some(
      (value) => value !== null,
    ) &&
    !nonempty(activation.evidence)
  ) {
    issues.push('Activation observations have no evidence artifact');
  }
  if (
    activation.executed === true &&
    (activation.selected !== true || activation.available !== true)
  )
    issues.push('Activation execution contradicts availability or selection');
  if (activation.selected === true && activation.available !== true)
    issues.push('Selection contradicts availability');
  if (
    run.condition === 'no-skill' &&
    [activation.available, activation.selected, activation.executed].includes(true)
  )
    issues.push('The no-skill condition reports the target skill present');
  if (
    observation.usage.durationMs !== null &&
    observation.usage.durationMs > definition.requirements.maxDurationMs
  )
    issues.push('Reported duration exceeds the frozen case budget');
  if (definition.requirements.maxTokens !== null) {
    const { inputTokens, outputTokens } = observation.usage;
    if (inputTokens === null || outputTokens === null)
      issues.push('Token budget cannot be checked because token telemetry is unavailable');
    else if (inputTokens + outputTokens > definition.requirements.maxTokens)
      issues.push('Reported token usage exceeds the frozen case budget');
  }
  return [...issues, ...nativeObservationIssues(observation, files, definition.requirements)];
}

export async function readPrepared(runDirectory) {
  const runBytes = await readRegular(runDirectory, 'run.json');
  const run = requireContract('run', parseJson(runBytes, 'run.json'));
  const caseBytes = await readRegular(runDirectory, 'private/case.json');
  const gradingBytes = await readRegular(runDirectory, 'private/grading.json');
  if (digest(caseBytes) !== run.caseRevision || digest(gradingBytes) !== run.graderRevision)
    fail('Frozen case or grading criteria changed');
  const definition = requireContract('case', parseJson(caseBytes, 'case snapshot'));
  const grading = requireContract('grading', parseJson(gradingBytes, 'grading snapshot'));
  if (definition.id !== run.caseId || grading.caseId !== run.caseId)
    fail('Snapshot identities do not match');
  const actorFiles = await readTree(join(runDirectory, 'actor'));
  if (
    snapshot(actorFiles) !== run.inputSnapshot ||
    !isDeepStrictEqual(records(actorFiles), run.actorFiles)
  )
    fail('Actor input snapshot changed after preparation');
  const declaredInputs = new Set([
    'request.md',
    ...definition.fixtures.map((fixture) => fixture.target),
  ]);
  for (const path of actorFiles.keys()) {
    const packageFile = path.startsWith('skill/') || path.startsWith('dependencies/');
    if (packageFile && run.skill === null) fail('The no-skill condition contains package inputs');
    if (!packageFile && !declaredInputs.has(path))
      fail('Actor snapshot contains undeclared task inputs');
    if (path.startsWith('dependencies/') && run.packageClosure === undefined)
      fail('Legacy runs cannot contain dependency snapshots');
  }
  const packages = await verifyFrozenPackages(runDirectory, run, actorFiles);
  return { run, definition, grading, actorFiles, packages, runBytes, caseBytes, gradingBytes };
}

export async function assess(runDirectory, artifactsDirectory, observationFile) {
  const { run, definition, grading, runBytes, caseBytes, gradingBytes } =
    await readPrepared(runDirectory);
  const artifacts = await readTree(artifactsDirectory);
  const observationBytes =
    observationFile === undefined
      ? null
      : await readRegular(dirname(observationFile), basename(observationFile));
  const observation =
    observationBytes === null
      ? null
      : requireContract('observation', parseJson(observationBytes, 'observation'));
  const criteria = gradeArtifacts(grading, artifacts);
  const problems =
    observation === null ? [] : executionIssues(observation, run, artifacts, definition);
  const status =
    observation === null || observation.execution.status === 'unavailable'
      ? 'not-executed'
      : problems.length > 0
        ? 'invalid'
        : criteria.some((criterion) => criterion.status === 'fail')
          ? 'artifact-fail'
          : criteria.some((criterion) => criterion.status === 'needs-review')
            ? 'needs-review'
            : 'artifact-pass';
  const result = requireContract('result', {
    schemaVersion: 1,
    assessmentId: randomUUID(),
    createdAt: new Date().toISOString(),
    run,
    status,
    evidenceTrust: 'unverified-import',
    evaluator: await toolIdentity(),
    observation,
    observationSha256: observationBytes === null ? null : digest(observationBytes),
    artifacts: records(artifacts),
    artifactSnapshot: snapshot(artifacts),
    criteria,
    limitations: [
      'This assessment imports evidence without authenticating its producer; artifact-pass is not behavioral success.',
      'Prepared directories alone do not enforce filesystem isolation; inspect the separate execution evidence.',
      ...(run.packageClosure === undefined
        ? [
            'This legacy run has no frozen dependency closure and must be prepared again before execution.',
          ]
        : []),
      ...(observation === null
        ? ['Execution, activation and usage telemetry are unavailable.']
        : observation.limitations),
      ...problems,
    ],
  });
  const destination = await freshDirectory('agent-skills-assessment-');
  await writeFiles(
    destination,
    new Map([
      ['result.json', json(result)],
      ['run.json', runBytes],
      ['case.json', caseBytes],
      ['grading.json', gradingBytes],
      ...[...artifacts].map(([name, bytes]) => [`artifacts/${name}`, bytes]),
      ...(observationBytes === null ? [] : [['observation.json', observationBytes]]),
    ]),
  );
  return { directory: destination, result };
}
