/** Versioned maintenance contracts; not part of the published package-manager API. */
import { readFileSync } from 'node:fs';
import { URL } from 'node:url';
import Ajv from 'ajv';
import {
  AgentSkillsError,
  ErrorCode,
  IssueCollector,
  inspectPath,
  normalizeSafePath,
} from '@jvm-expert/core';

const ajv = new Ajv({ allErrors: true, jsonPointers: true, strictKeywords: true });
ajv.addFormat(
  'safe-relative-path',
  (value) => inspectPath(value) === undefined && normalizeSafePath(value) === value,
);
export const contractNames = [
  'common',
  'case',
  'grading',
  'run',
  'observation',
  'result',
  'runtime',
  'qualification',
  'review',
];
for (const name of contractNames) {
  const schema = JSON.parse(
    readFileSync(new URL(`./schemas/${name}.schema.json`, import.meta.url), 'utf8'),
  );
  ajv.addSchema(schema);
}

export function validateContract(kind, value) {
  const validate = ajv.getSchema(`https://agent-skills.local/evals/${kind}/v1`);
  if (validate === undefined) throw new Error(`Unknown evaluation contract: ${kind}`);
  const issues = new IssueCollector();
  if (!validate(value)) {
    for (const error of validate.errors ?? []) {
      issues.error(
        `eval.${kind}.${error.keyword}`,
        error.dataPath || '/',
        `${error.message}: ${JSON.stringify(error.params)}`,
        `Use the version 1 ${kind} contract in scripts/evaluation/schemas`,
      );
    }
  }
  return issues.report();
}

export function requireContract(kind, value) {
  const report = validateContract(kind, value);
  if (!report.ok) {
    throw new AgentSkillsError(ErrorCode.INVALID_PACKAGE, `Invalid evaluation ${kind}`, {
      details: report.errors.map((issue) => `${issue.at}: ${issue.message}`),
      hints: [`Check scripts/evaluation/schemas/${kind}.schema.json`],
    });
  }
  return value;
}
