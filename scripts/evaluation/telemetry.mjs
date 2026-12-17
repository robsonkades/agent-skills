/** Offline interpretation of explicitly selected native journals. Never executes a client. */
import { Buffer } from 'node:buffer';
import { basename, dirname } from 'node:path';
import { TextDecoder } from 'node:util';
import { createEvaluationTraceInterpreter } from '../../packages/cli/dist/container.js';
import { requireContract } from './contracts.mjs';
import { digest, fail, freshDirectory, parseJson, readRegular, writeFiles } from './files.mjs';

export function telemetryInterpreter(runtime) {
  if (runtime.telemetry === undefined) return null;
  const interpret = createEvaluationTraceInterpreter(
    runtime.agent,
    runtime.telemetry.format,
    runtime.client.version,
  );
  if (interpret === undefined)
    fail(
      'No native trace interpreter is registered for this adapter, format and exact client version',
    );
  return interpret;
}

export function interpretTelemetry(runtime, bytes) {
  const interpret = telemetryInterpreter(runtime);
  if (interpret === null)
    fail('Native trace interpretation requires an explicit runtime telemetry format');
  let source;
  try {
    source = new TextDecoder('utf-8', { fatal: true }).decode(bytes);
  } catch {
    fail('Native journal is not valid UTF-8');
  }
  const summary = interpret(source);
  if (summary.model !== runtime.model)
    fail('Native trace model differs from the pinned runtime model');
  return {
    schemaVersion: 1,
    ...summary,
    rawSha256: digest(bytes),
    evidenceTrust: 'unverified-import',
  };
}

export function nativeBudgetIssues(summary, requirements) {
  if (requirements.maxTokens === null) return [];
  if (summary.usage === null)
    return ['Token budget cannot be checked because native token telemetry is unavailable'];
  return summary.usage.inputTokens + summary.usage.outputTokens > requirements.maxTokens
    ? ['Reported token usage exceeds the frozen case budget']
    : [];
}

export function nativeObservationIssues(observation, artifacts, requirements) {
  const native = observation.nativeTrace;
  if (native === undefined) return [];
  const raw = artifacts.get(native.rawPath);
  if (raw === undefined || digest(raw) !== native.rawSha256)
    return ['Native journal is missing or its hash changed'];
  try {
    const summary = interpretTelemetry(
      {
        agent: native.agent,
        telemetry: { format: native.format },
        client: { version: native.clientVersion },
        model: observation.environment.model,
      },
      raw,
    );
    const issues = [...summary.issues, ...nativeBudgetIssues(summary, requirements)];
    if (!observation.environment.client.endsWith(`@${native.clientVersion}`))
      issues.push('Observation client version differs from the native journal metadata');
    for (const key of ['inputTokens', 'outputTokens', 'cachedTokens'])
      if (observation.usage[key] !== (summary.usage?.[key] ?? null))
        issues.push(`Observation ${key} differs from the native journal`);
    return issues;
  } catch (error) {
    return [error.message];
  }
}

export async function inspectTrace(runtimeFile, journalFile) {
  const runtimeBytes = await readRegular(dirname(runtimeFile), basename(runtimeFile));
  const runtime = requireContract('runtime', parseJson(runtimeBytes, 'runtime'));
  const raw = await readRegular(dirname(journalFile), basename(journalFile));
  const summary = interpretTelemetry(runtime, raw);
  const directory = await freshDirectory('agent-skills-trace-');
  await writeFiles(
    directory,
    new Map([
      ['runtime.json', runtimeBytes],
      ['native.jsonl', raw],
      ['summary.json', Buffer.from(`${JSON.stringify(summary, null, 2)}\n`)],
    ]),
  );
  return { directory, summary };
}
