#!/usr/bin/env node
// Governance register check — the ungoverned declaration made executable.
//
//   node check-governance-register.mjs <register.json> [--today=YYYY-MM-DD]
//
// Exit 0 = metadata passes the checks below; this does not prove controls actually run.
// Exit 1 = invalid/stale entry metadata. Exit 2 = invalid invocation or unreadable/root-invalid input.
//
// Run on register changes and on a schedule to detect elapsed review dates.
// Schema: references/governance/fitness-functions/ungoverned.md. Uses Node built-ins only.

import { isUtf8 } from 'node:buffer';
import fs from 'node:fs';
import { parseUniqueJson } from './parse-unique-json.mjs';

const MODES = ['T', 'C', 'M', 'none'];
const DATE = /^\d{4}-\d{2}-\d{2}$/;
// Permit formatting inside real text without letting controls alone count as a value.
const text = (value) =>
  typeof value === 'string' &&
  /[^\p{White_Space}\p{Cc}\p{Cf}\p{Cs}\p{Default_Ignorable_Code_Point}]/u.test(value);
const object = (value) => value !== null && typeof value === 'object' && !Array.isArray(value);
function validDate(value) {
  if (typeof value !== 'string' || !DATE.test(value)) return false;
  const date = new Date(`${value}T00:00:00.000Z`);
  return Number.isFinite(date.getTime()) && date.toISOString().slice(0, 10) === value;
}

// Keep input-derived terminal, direction and line controls visible without changing the data.
function diagnostic(value) {
  return String(value).replace(/[\p{Cc}\p{Cf}\p{Zl}\p{Zp}]/gu, (character) => {
    const point = character.codePointAt(0);
    return point <= 0xffff
      ? `\\u${point.toString(16).padStart(4, '0')}`
      : `\\u{${point.toString(16)}}`;
  });
}

function inputError(message) {
  process.stderr.write(`${diagnostic(message)}\n`);
  return 2;
}

/** Whole days between two ISO dates. Days, not months, so that weekly is not rounded to monthly. */
function daysBetween(fromIso, toIso) {
  return (Date.parse(`${toIso}T00:00:00Z`) - Date.parse(`${fromIso}T00:00:00Z`)) / 86400000;
}

// One period plus the slack a real calendar needs. An unrecognised cadence is deliberately NOT
// given a default here — see the lapse check below.
const CADENCE_DAYS = {
  weekly: 8,
  fortnightly: 15,
  monthly: 32,
  quarterly: 94,
  'half-yearly': 185,
  annually: 367,
};

function checkEntry(e, i, today, fail) {
  if (!object(e)) {
    fail(`entry #${i + 1}`, 'must be an object');
    return;
  }
  const name = text(e.characteristic) ? e.characteristic : `entry #${i + 1}`;
  if (!text(e.characteristic)) fail(`entry #${i + 1}`, 'no characteristic name');

  if (!MODES.includes(e.governance)) {
    const mode = typeof e.governance === 'string' ? JSON.stringify(e.governance) : 'non-string';
    fail(name, `governance must be one of ${MODES.join(', ')} — found ${mode}`);
    return;
  }

  // Every entry, governed or not, has an accountable person and a live review date.
  if (!text(e.owner)) fail(name, 'no owner (nonblank string required)');
  if (!validDate(e.review)) fail(name, 'invalid review date (real YYYY-MM-DD required)');
  else if (e.review < today) fail(name, `review date ${e.review} has passed`);

  if (e.governance === 'none') {
    // Ungoverned is a decision, not an omission: it has to say what is exposed.
    if (!text(e.risk))
      fail(name, 'declared ungoverned with no "risk" sentence naming what is exposed');
    return;
  }

  if (!text(e.metric)) fail(name, 'governed with no metric');
  if (!text(e.consequence)) fail(name, 'governed with no consequence');

  if (e.governance === 'M') {
    if (!text(e.criterion))
      fail(name, 'manual with no written criterion — the verdict is then an opinion');
    if (!text(e.cadence)) fail(name, 'manual with no cadence');
    if (!validDate(e.lastVerdict)) {
      fail(
        name,
        'manual lastVerdict is missing or invalid — a real recorded review date is required',
      );
    } else if (e.lastVerdict > today) {
      fail(name, 'manual lastVerdict is in the future');
    } else if (text(e.cadence)) {
      const allowed = Object.hasOwn(CADENCE_DAYS, e.cadence) ? CADENCE_DAYS[e.cadence] : undefined;
      if (allowed === undefined) {
        // A cadence the checker cannot read is a cadence it cannot check. Passing here would ship
        // the failBuildOnCVSS defect into this file: green because nothing was ever evaluated.
        fail(
          name,
          `unrecognised cadence ${JSON.stringify(e.cadence)} — the lapse check cannot run, so it ` +
            `would silently pass. Use one of: ${Object.keys(CADENCE_DAYS).join(', ')}`,
        );
      } else if (daysBetween(e.lastVerdict, today) > allowed) {
        fail(name, `manual verdict last recorded ${e.lastVerdict}, past its ${e.cadence} cadence`);
      }
    }
  } else {
    if (!text(e.threshold)) fail(name, 'governed with no threshold');
    if (!text(e.site)) fail(name, 'governed with no site — nowhere for it to run');
  }
}

function main(args) {
  const paths = args.filter((arg) => !arg.startsWith('--'));
  const dates = args.filter((arg) => arg.startsWith('--today='));
  if (!paths[0] || paths.length !== 1 || dates.length > 1 || args.length !== 1 + dates.length) {
    return inputError('usage: check-governance-register.mjs <register.json> [--today=YYYY-MM-DD]');
  }
  const today = dates[0]?.slice('--today='.length) ?? new Date().toISOString().slice(0, 10);
  if (!validDate(today)) return inputError(`--today must be YYYY-MM-DD, got ${today}`);

  const [path] = paths;
  let bytes;
  try {
    bytes = fs.readFileSync(path);
  } catch (error) {
    return inputError(`cannot read register ${path}: ${error.code ?? 'read failed'}`);
  }
  if (!isUtf8(bytes)) return inputError(`cannot read register ${path}: invalid UTF-8`);
  let register;
  try {
    register = parseUniqueJson(bytes.toString('utf8'));
  } catch {
    // Parser messages can include file contents in CI logs.
    return inputError(`cannot read register ${path}: invalid JSON or duplicate key`);
  }
  if (!object(register) || !Array.isArray(register.entries)) {
    return inputError(`register ${path} has no "entries" array`);
  }

  const { entries, reviewed } = register;
  const failures = [];
  const fail = (name, msg) => failures.push(`${name}: ${msg}`);
  if (!entries.length)
    fail('register', 'no entries — no control or uncovered-risk metadata to assess');
  const ids = new Set();
  for (const [i, entry] of entries.entries()) {
    checkEntry(entry, i, today, fail);
    if (!object(entry) || entry.id === undefined) continue;
    if (!text(entry.id)) fail(`entry #${i + 1}`, 'invalid control ID');
    else if (ids.has(entry.id)) fail(`entry #${i + 1}`, 'duplicate control ID');
    else ids.add(entry.id);
  }
  if (reviewed !== undefined) {
    if (!validDate(reviewed) || reviewed > today) {
      fail('register', 'reviewed must be a real date no later than today');
    } else if (daysBetween(reviewed, today) > 367) {
      fail('register', `last reviewed ${reviewed}, beyond the 367-day register policy`);
    }
  }
  if (failures.length) {
    process.stdout.write(`${diagnostic(path)}: ${failures.length} problem(s)\n`);
    for (const failure of failures) process.stdout.write(`  - ${diagnostic(failure)}\n`);
    return 1;
  }

  const ungoverned = entries.filter((entry) => entry.governance === 'none').length;
  const governed = entries.length - ungoverned;
  process.stdout.write(
    `${diagnostic(path)}: metadata OK — ${entries.length} entry(s): ${governed} control record(s), ${ungoverned} uncovered risk record(s). Execution and coverage are not verified.\n`,
  );
  return 0;
}

// Let the event loop finish pending writes to pipes before exiting.
process.exitCode = main(process.argv.slice(2));
