#!/usr/bin/env node
/** Maintenance CLI: validate cases, prepare fresh inputs, assess imported artifacts. */
import { resolve } from 'node:path';
import { parseArgs } from 'node:util';
import { AgentSkillsError, ErrorCode, exitCodeFor } from '@jvm-expert/core';
import { assess, checkCases, defaultRoot, prepare } from './evaluation/runner.mjs';
import { execute, qualify } from './evaluation/executor.mjs';
import { reviewAssessment } from './evaluation/review.mjs';
import { inspectTrace } from './evaluation/telemetry.mjs';

const usage =
  'Usage: npm run evals -- check [--root DIR] | prepare CASE [--root DIR] [--condition current|revised|no-skill] [--skill-dir DIR] [--dependency-dir DIR] [--trial N] | qualify RUN_DIR RUNTIME_FILE | execute RUN_DIR RUNTIME_FILE | assess RUN_DIR ARTIFACTS_DIR [--observation FILE] | review ASSESSMENT_DIR REVIEW_FILE | trace RUNTIME_FILE JOURNAL_FILE';
try {
  let parsed;
  try {
    parsed = parseArgs({
      allowPositionals: true,
      strict: true,
      options: {
        root: { type: 'string' },
        condition: { type: 'string' },
        'skill-dir': { type: 'string' },
        'dependency-dir': { type: 'string' },
        trial: { type: 'string' },
        observation: { type: 'string' },
        help: { type: 'boolean' },
      },
    });
  } catch (error) {
    throw new AgentSkillsError(ErrorCode.USAGE, error.message, { hints: [usage] });
  }
  const {
    positionals: [command, ...args],
    values,
  } = parsed;
  const allowed = {
    check: ['root'],
    prepare: ['root', 'condition', 'skill-dir', 'dependency-dir', 'trial'],
    assess: ['observation'],
    execute: [],
    qualify: [],
    review: [],
    trace: [],
  };
  if (values.help) console.log(usage);
  else {
    if (
      allowed[command] === undefined ||
      Object.keys(values).some((key) => !allowed[command].includes(key))
    ) {
      throw new AgentSkillsError(
        ErrorCode.USAGE,
        'Unsupported evaluation command or option. Execution requires the offline container workflow.',
        { hints: [usage] },
      );
    }
    const arity = { check: 0, prepare: 1, assess: 2, execute: 2, qualify: 2, review: 2, trace: 2 }[
      command
    ];
    if (args.length !== arity) throw new AgentSkillsError(ErrorCode.USAGE, usage);
    let output;
    if (command === 'check') {
      output = await checkCases(values.root === undefined ? defaultRoot : resolve(values.root));
      process.exitCode = output.exitCode;
    } else if (command === 'prepare') {
      output = await prepare(
        values.root === undefined ? defaultRoot : resolve(values.root),
        args[0],
        {
          ...(values.condition === undefined ? {} : { condition: values.condition }),
          ...(values['skill-dir'] === undefined
            ? {}
            : { skillDirectory: resolve(values['skill-dir']) }),
          ...(values['dependency-dir'] === undefined
            ? {}
            : { dependencyDirectory: resolve(values['dependency-dir']) }),
          ...(values.trial === undefined ? {} : { trial: Number(values.trial) }),
        },
      );
    } else if (command === 'trace') {
      output = await inspectTrace(resolve(args[0]), resolve(args[1]));
      process.exitCode = output.summary.issues.length === 0 ? 0 : 1;
    } else if (command === 'qualify') {
      output = await qualify(resolve(args[0]), resolve(args[1]));
      process.exitCode = output.status === 'qualified' ? 0 : 1;
    } else if (command === 'execute') {
      output = await execute(resolve(args[0]), resolve(args[1]));
      process.exitCode = output.status === 'completed' ? 0 : 1;
    } else if (command === 'review') {
      output = await reviewAssessment(resolve(args[0]), resolve(args[1]));
      process.exitCode = output.result.status === 'artifact-pass' ? 0 : 1;
    } else {
      output = await assess(
        resolve(args[0]),
        resolve(args[1]),
        values.observation === undefined ? undefined : resolve(values.observation),
      );
      process.exitCode = output.result.status === 'artifact-pass' ? 0 : 1;
    }
    console.log(JSON.stringify(output, null, 2));
  }
} catch (error) {
  console.error(
    JSON.stringify({
      code: error.code ?? ErrorCode.INTERNAL,
      message: error.message,
      details: error.details ?? [],
      hints: error.hints ?? [usage],
    }),
  );
  process.exitCode = exitCodeFor(error);
}
