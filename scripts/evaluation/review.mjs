/** Record an accountable semantic judgment; matching evidence is not an automatic grader. */
import { Buffer } from 'node:buffer';
import { randomUUID } from 'node:crypto';
import { basename, dirname, join } from 'node:path';
import { isDeepStrictEqual } from 'node:util';
import { requireContract } from './contracts.mjs';
import {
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
import { gradeArtifacts, toolIdentity } from './runner.mjs';

const json = (value) => Buffer.from(`${JSON.stringify(value, null, 2)}\n`);

export async function reviewAssessment(assessmentDirectory, reviewFile) {
  const resultBytes = await readRegular(assessmentDirectory, 'result.json');
  const result = requireContract('result', parseJson(resultBytes, 'result'));
  const gradingBytes = await readRegular(assessmentDirectory, 'grading.json');
  const caseBytes = await readRegular(assessmentDirectory, 'case.json');
  const runBytes = await readRegular(assessmentDirectory, 'run.json');
  const grading = requireContract('grading', parseJson(gradingBytes, 'grading'));
  const definition = requireContract('case', parseJson(caseBytes, 'case'));
  const run = requireContract('run', parseJson(runBytes, 'run'));
  if (
    digest(gradingBytes) !== result.run.graderRevision ||
    digest(caseBytes) !== result.run.caseRevision ||
    !isDeepStrictEqual(run, result.run) ||
    grading.caseId !== run.caseId ||
    definition.id !== run.caseId
  )
    fail('Assessment inputs changed');
  const artifacts = await readTree(join(assessmentDirectory, 'artifacts'));
  if (
    snapshot(artifacts) !== result.artifactSnapshot ||
    !isDeepStrictEqual(records(artifacts), result.artifacts)
  )
    fail('Assessment artifacts changed');
  const observationBytes =
    result.observation === null ? null : await readRegular(assessmentDirectory, 'observation.json');
  if (
    observationBytes !== null &&
    (digest(observationBytes) !== result.observationSha256 ||
      !isDeepStrictEqual(parseJson(observationBytes, 'observation'), result.observation))
  )
    fail('Assessment observation changed');
  const reviewBytes = await readRegular(dirname(reviewFile), basename(reviewFile));
  const review = requireContract('review', parseJson(reviewBytes, 'review'));
  if (
    review.assessmentId !== result.assessmentId ||
    review.resultSha256 !== digest(resultBytes) ||
    review.artifactSnapshot !== result.artifactSnapshot ||
    review.graderRevision !== result.run.graderRevision
  )
    fail('Review does not identify this exact assessment');
  const manual = grading.criteria.filter((criterion) => criterion.kind === 'manual');
  const ids = review.decisions.map((item) => item.id);
  if (
    new Set(ids).size !== ids.length ||
    ids.length !== manual.length ||
    manual.some((item) => !ids.includes(item.id))
  )
    fail('Review must address every manual criterion exactly once, and no objective criteria');
  for (const decision of review.decisions) {
    const criterion = manual.find((item) => item.id === decision.id);
    if (
      decision.rationale.trim().length === 0 ||
      !decision.evidence.some((item) => item.artifact === criterion.artifact)
    )
      fail('Review must explain the decision and cite the required artifact');
    for (const reference of decision.evidence) {
      const content = artifacts.get(reference.artifact);
      if (
        content === undefined ||
        digest(content) !== reference.sha256 ||
        reference.quote.trim().length === 0 ||
        !content.includes(Buffer.from(reference.quote))
      )
        fail('Review evidence does not match the retained artifact bytes');
    }
  }
  // Recompute objective obligations. A manual judgment can never waive a failed objective check.
  const criteria = gradeArtifacts(grading, artifacts).map((criterion) => {
    if (criterion.status !== 'needs-review') return criterion;
    const decision = review.decisions.find((item) => item.id === criterion.id);
    return { ...criterion, status: decision.status, detail: decision.rationale };
  });
  const status = ['invalid', 'not-executed'].includes(result.status)
    ? result.status
    : criteria.some((item) => item.status === 'fail')
      ? 'artifact-fail'
      : criteria.some((item) => item.status === 'needs-review')
        ? 'needs-review'
        : 'artifact-pass';
  const reviewed = requireContract('result', {
    ...result,
    assessmentId: randomUUID(),
    createdAt: new Date().toISOString(),
    evaluator: await toolIdentity(),
    status,
    criteria,
    limitations: [
      ...result.limitations,
      'Semantic decisions are attributed reviewer claims with checked citations, not automatic correctness or authenticated reviewer independence.',
    ],
  });
  const destination = await freshDirectory('agent-skills-assessment-');
  await writeFiles(
    destination,
    new Map([
      ['result.json', json(reviewed)],
      ['parent-result.json', resultBytes],
      ['review.json', reviewBytes],
      ['run.json', runBytes],
      ['case.json', caseBytes],
      ['grading.json', gradingBytes],
      ...[...artifacts].map(([path, bytes]) => [`artifacts/${path}`, bytes]),
      ...(observationBytes === null ? [] : [['observation.json', observationBytes]]),
    ]),
  );
  return { directory: destination, result: reviewed };
}
