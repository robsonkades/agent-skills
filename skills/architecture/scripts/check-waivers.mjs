#!/usr/bin/env node
// Read a protected policy and optional unsuppressed hard-gate report. No dependencies.
import { isUtf8 } from 'node:buffer';
import { readFileSync } from 'node:fs';
import { isDeepStrictEqual } from 'node:util';
import { parseUniqueJson } from './parse-unique-json.mjs';

const usage =
  'usage: check-waivers.mjs policy.json [report.json --revision=ID] [--previous=policy.json] [--today=YYYY-MM-DD]';
const object = (v) => v !== null && typeof v === 'object' && !Array.isArray(v);
const text = (v) =>
  typeof v === 'string' && /[^\p{White_Space}\p{C}\p{Default_Ignorable_Code_Point}]/u.test(v);
const id = (v) => typeof v === 'string' && /^[a-zA-Z0-9][a-zA-Z0-9._-]*$/.test(v);
const date = (v) =>
  typeof v === 'string' &&
  /^\d{4}-\d{2}-\d{2}$/.test(v) &&
  Number.isFinite(Date.parse(v)) &&
  new Date(v).toISOString().startsWith(v);
const subject = (v) => text(v) && !/[\s\p{C}\p{Default_Ignorable_Code_Point}*?[\]{}]/u.test(v);
const scope = (v) =>
  object(v) && Object.keys(v).length === 2 && subject(v.source) && subject(v.target);
const key = (standard, edge) => JSON.stringify([standard, edge.source, edge.target]);
const uniqueIds = (values) =>
  Array.isArray(values) && values.every(id) && new Set(values).size === values.length;

function read(path, label) {
  try {
    const bytes = readFileSync(path);
    if (!isUtf8(bytes)) throw Error();
    return parseUniqueJson(bytes.toString('utf8'));
  } catch {
    throw new Error(label + ': supply readable UTF-8 JSON with unique keys');
  }
}

function policyIndex(policy, today, fail) {
  if (!object(policy) || !Array.isArray(policy.standards) || !Array.isArray(policy.waivers))
    throw new Error('policy requires standards and waivers arrays');
  const rules = new Map();
  const grants = new Map();
  const records = new Map();
  const evidence = new Set();
  if (!policy.standards.length) fail('empty standards inventory');
  for (const [i, rule] of policy.standards.entries()) {
    if (
      !object(rule) ||
      !id(rule.id) ||
      typeof rule.waivable !== 'boolean' ||
      !uniqueIds(rule.approvers) ||
      (rule.waivable && !rule.approvers.length)
    ) {
      fail('invalid standard or approvers at #' + (i + 1));
    } else if (rules.has(rule.id)) fail('duplicate standard ' + rule.id);
    else rules.set(rule.id, rule);
  }
  for (const [i, w] of policy.waivers.entries()) {
    if (!object(w) || !id(w.id)) {
      fail('invalid waiver at #' + (i + 1));
      continue;
    }
    const reject = (reason) => fail(w.id + ': ' + reason);
    const rule = rules.get(w.standard);
    if (!rule) reject('unknown standard');
    else if (!rule.waivable) reject('non-waivable standard');
    else if (!rule.approvers.includes(w.approvedBy)) reject('unauthorized approver');
    if (records.has(w.id)) reject('duplicate waiver ID');
    records.set(w.id, w);
    for (const field of ['owner', 'reason', 'risk', 'remediation', 'trackingIssue']) {
      if (!text(w[field])) reject('missing ' + field);
    }
    if (!id(w.compensatingControl)) reject('missing compensatingControl ID');
    if (!subject(w.approvalEvidence)) reject('missing approvalEvidence reference');
    else if (evidence.has(w.approvalEvidence)) reject('reused approval evidence');
    else evidence.add(w.approvalEvidence);
    if (w.riskAccepted !== true) reject('risk acceptance required');
    if (!date(w.issued) || !date(w.expires) || w.issued > w.expires) reject('invalid UTC interval');
    else if (today && w.issued > today) reject('not yet active');
    else if (today && w.expires < today) reject('expired');
    if (!scope(w.scope) || !id(w.standard)) {
      reject('expected exact source and target scope and standard ID');
      continue;
    }
    const identity = key(w.standard, w.scope);
    if (grants.has(identity)) reject('overlapping waiver');
    grants.set(identity, w);
  }
  return { rules, grants, records, evidence };
}

function checkChanges(previous, current, fail) {
  for (const [name, waiver] of current.records) {
    if (previous.records.has(name)) {
      if (!isDeepStrictEqual(waiver, previous.records.get(name)))
        fail(name + ': immutable waiver changed, require new ID and approval');
    } else if (previous.evidence.has(waiver.approvalEvidence)) {
      fail(name + ': new waiver reused previous approval');
    }
  }
}

function checkReport(report, revision, policy, fail) {
  if (!object(report) || !Array.isArray(report.checks))
    throw new Error('report requires a checks array');
  if (report.revision !== revision) {
    fail('INCONCLUSIVE: wrong report revision');
    return;
  }
  const seen = new Set();
  for (const c of report.checks) {
    if (!object(c) || !policy.rules.has(c.standard)) {
      fail('INCONCLUSIVE: unknown or missing report standard');
      continue;
    }
    const rule = c.standard;
    if (seen.has(rule)) fail(rule + ': duplicate report check');
    seen.add(rule);
    if (
      c.complete !== true ||
      !Number.isSafeInteger(c.examined) ||
      c.examined < 1 ||
      !Array.isArray(c.findings)
    ) {
      fail(rule + ': INCONCLUSIVE, incomplete scan');
      if (!Array.isArray(c.findings)) continue;
    } else if (!c.findings.length) {
      console.log(rule + ': PASS, examined ' + c.examined);
    }
    for (const [i, edge] of c.findings.entries()) {
      const position = rule + ' finding #' + (i + 1);
      if (!scope(edge)) {
        fail(position + ': invalid scope');
        continue;
      }
      const label = position + ' ' + edge.source + ' -> ' + edge.target;
      const waiver = policy.grants.get(key(rule, edge));
      if (!waiver) fail(label + ': FAIL, no matching waiver');
      else if (
        !uniqueIds(c.verifiedControls) ||
        !c.verifiedControls.includes(waiver.compensatingControl)
      )
        fail(label + ': FAIL, missing verified control for ' + waiver.id);
      else console.log(label + ': FAIL, covered by ' + waiver.id + ' through ' + waiver.expires);
    }
  }
  for (const name of policy.rules.keys()) {
    if (!seen.has(name)) fail(name + ': INCONCLUSIVE, missing check');
  }
}

function main(args) {
  const paths = args.filter((arg) => !arg.startsWith('--'));
  const options = new Map();
  for (const arg of args.filter((a) => a.startsWith('--'))) {
    const match = /^--(today|revision|previous)=(.+)$/.exec(arg);
    if (!match || options.has(match[1])) throw new Error(usage);
    options.set(match[1], match[2]);
  }
  const today = options.get('today') ?? new Date().toISOString().slice(0, 10);
  const revision = options.get('revision');
  if (
    !date(today) ||
    !paths[0] ||
    paths.length !== (revision ? 2 : 1) ||
    (revision && !subject(revision))
  )
    throw new Error(usage);
  let failed = false;
  const fail = (message) => {
    failed = true;
    console.error(message);
  };
  const current = policyIndex(read(paths[0], 'policy'), today, fail);
  if (options.has('previous')) {
    const previous = policyIndex(read(options.get('previous'), 'previous policy'), null, fail);
    checkChanges(previous, current, fail);
  }
  // An invalid ledger cannot cover failures. Still show the raw report for remediation.
  if (failed) current.grants.clear();
  if (revision) checkReport(read(paths[1], 'report'), revision, current, fail);
  if (failed) return 1;
  console.log(
    revision
      ? 'Report checked against policy. Verify provenance and coverage separately.'
      : 'Waiver records checked. No execution or approval authenticity verified.',
  );
  return 0;
}

try {
  process.exitCode = main(process.argv.slice(2));
} catch (error) {
  console.error(error.message);
  process.exitCode = 2;
}
