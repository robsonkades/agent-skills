#!/usr/bin/env node
/**
 * Refuses a skill whose contents changed without its `version` moving.
 *
 * Nothing else catches this. `validate` sees one package and no history; `registry:build`
 * recomputes the integrity hash happily whatever the version says. So a correction can ship
 * under a version that is already published, and that breaks in two silent ways: a consumer
 * holding a lockfile pinned to the old hash fails integrity verification, and a consumer who
 * already installed that version never receives the change at all.
 *
 * Local runs default to HEAD for uncommitted edits. GitHub Actions uses the PR base,
 * pre-push commit, or preceding release instead, so committing a regenerated index cannot
 * make an illegal same-version change validate itself. Missing baselines fail closed.
 *
 *   node scripts/check-version-bumps.mjs [--base-ref <ref> | --base-registry <file>]
 */
import { execFileSync } from 'node:child_process';
import { readFile } from 'node:fs/promises';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { TextEncoder } from 'node:util';

import {
  AgentSkillsError,
  ErrorCode,
  ExitCode,
  computePackageIntegrity,
  exitCodeFor,
  isAgentSkillsError,
  isIntegrityString,
  loadPackageFromDirectory,
  parseRegistryIndex,
  parseVersion,
} from '@jvm-expert/core';
import { NodeFileSystem, NodeHasher } from '@jvm-expert/node';

const repoRoot = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const skillsDir = join(repoRoot, 'skills');

const fs = new NodeFileSystem();
const hasher = new NodeHasher();

const usage =
  'Usage: node scripts/check-version-bumps.mjs [--base-ref <ref> | --base-registry <file>]';
const baselineHints = [
  'In GitHub Actions, use actions/checkout with fetch-depth: 0 to fetch history and tags',
  'Fetch the required base commit/tag, then run npm run check:versions -- --base-ref <ref>',
  'Or supply a trusted independent registry: npm run check:versions -- --base-registry <file>',
];

function baselineError(message, cause) {
  return new AgentSkillsError(ErrorCode.IO_ERROR, `Version baseline: ${message}`, {
    cause,
    details: cause instanceof Error ? [cause.message] : [],
    hints: baselineHints,
  });
}

function options(args) {
  if (args.length === 0) return {};
  if (
    args.length !== 2 ||
    !['--base-ref', '--base-registry'].includes(args[0]) ||
    !args[1].trim() ||
    args[1].startsWith('-')
  ) {
    throw new AgentSkillsError(ErrorCode.USAGE, usage, { hints: [usage] });
  }
  return args[0] === '--base-ref' ? { ref: args[1] } : { file: args[1] };
}

function git(...args) {
  try {
    return execFileSync('git', args, {
      cwd: repoRoot,
      encoding: 'utf8',
      stdio: ['ignore', 'pipe', 'pipe'],
      maxBuffer: 16 * 1024 * 1024,
      timeout: 10_000,
      windowsHide: true,
    });
  } catch (cause) {
    throw baselineError(`could not run git ${args.join(' ')}`, cause);
  }
}

function commitFor(ref) {
  return git('rev-parse', '--verify', '--end-of-options', `${ref}^{commit}`).trim();
}

async function readBaselineFile(path) {
  try {
    return await readFile(path, 'utf8');
  } catch (cause) {
    throw baselineError(`could not read ${path}`, cause);
  }
}

async function githubBaseRef() {
  if (git('rev-parse', '--is-shallow-repository').trim() === 'true') {
    throw baselineError('automatic CI selection requires complete history; this clone is shallow');
  }
  const eventName = process.env.GITHUB_EVENT_NAME;
  const ref = process.env.GITHUB_REF ?? '';
  if (eventName === 'workflow_dispatch' || (eventName === 'push' && ref.startsWith('refs/tags/'))) {
    // Starting at the first parent excludes every tag on the candidate commit, including
    // aliases. First-parent traversal avoids choosing a release from a merged side branch.
    const tag = git(
      'describe',
      '--tags',
      '--abbrev=0',
      '--first-parent',
      '--match',
      'v[0-9]*',
      'HEAD^',
    ).trim();
    parseVersion(tag.slice(1), 'version baseline release tag');
    return `refs/tags/${tag}`;
  }
  if (eventName !== 'pull_request' && !(eventName === 'push' && ref.startsWith('refs/heads/'))) {
    throw baselineError(`unsupported GitHub event/ref: ${eventName ?? '(missing)'} ${ref}`);
  }
  const eventPath = process.env.GITHUB_EVENT_PATH;
  if (!eventPath) throw baselineError('GITHUB_EVENT_PATH is missing');
  let event;
  try {
    event = JSON.parse(await readBaselineFile(eventPath));
  } catch (cause) {
    throw baselineError(`could not read GitHub event ${eventPath}`, cause);
  }
  const sha = eventName === 'pull_request' ? event?.pull_request?.base?.sha : event?.before;
  if (
    typeof sha !== 'string' ||
    !/^(?:[a-f0-9]{40}|[a-f0-9]{64})$/i.test(sha) ||
    /^0+$/.test(sha)
  ) {
    throw baselineError(
      `${eventName} has no valid base commit SHA (new branches need an explicit baseline)`,
    );
  }
  return sha;
}

async function loadBaseline(selected) {
  let yaml;
  let source;
  if (selected.file !== undefined) {
    const path = resolve(selected.file);
    yaml = await readBaselineFile(path);
    source = `${path} (${hasher.hash(new TextEncoder().encode(yaml))})`;
  } else {
    const inActions = process.env.GITHUB_ACTIONS === 'true';
    const ref = selected.ref ?? (inActions ? await githubBaseRef() : 'HEAD');
    const commit = commitFor(ref);
    if (inActions && commit === commitFor('HEAD')) {
      throw baselineError(`${ref} resolves to HEAD; CI requires an independent base commit`);
    }
    source = `${ref} (${commit}):registry/skills.yaml`;
    yaml = git('show', `${commit}:registry/skills.yaml`);
  }
  console.log(`version baseline: ${source}`);
  const baseline = parseRegistryIndex(yaml, { source: `version baseline ${source}` });
  if (baseline.skills.length === 0) throw baselineError(`${source} contains no skill versions`);

  const published = new Map();
  const names = new Set();
  for (const skill of baseline.skills) {
    if (names.has(skill.name)) throw baselineError(`duplicate skill ${skill.name} in ${source}`);
    names.add(skill.name);
    for (const version of skill.versions) {
      const key = `${skill.name}@${version.version}`;
      if (published.has(key)) throw baselineError(`duplicate version ${key} in ${source}`);
      if (version.integrity === undefined || !isIntegrityString(version.integrity)) {
        throw baselineError(`missing or invalid integrity for ${key} in ${source}`);
      }
      published.set(key, version.integrity);
    }
  }
  return published;
}

async function check(selected) {
  const published = await loadBaseline(selected);
  const entries = (await fs.readDir(skillsDir))
    .filter((item) => item.isDirectory || item.isSymbolicLink)
    .sort((a, b) => a.name.localeCompare(b.name));
  if (entries.length === 0) {
    throw new AgentSkillsError(
      ErrorCode.INVALID_PACKAGE,
      `Catalog has no package directories: ${skillsDir}`,
      {
        hints: ['Restore the skills directory before checking version bumps'],
      },
    );
  }
  const stale = [];
  let compared = 0;
  for (const entry of entries) {
    if (entry.isSymbolicLink) {
      throw new AgentSkillsError(
        ErrorCode.UNSAFE_PATH,
        `Symbolic links are not allowed as catalog packages: ${entry.name}`,
        {
          hints: ['Replace the link with a real package directory'],
        },
      );
    }
    const { pkg, issues } = await loadPackageFromDirectory(fs, join(skillsDir, entry.name), {
      strict: true,
    });
    const errors = issues.filter((issue) => issue.severity === 'error');
    if (errors.length > 0) {
      throw new AgentSkillsError(ErrorCode.INVALID_PACKAGE, `Invalid package: ${entry.name}`, {
        details: errors.map((issue) => issue.message),
        hints: [`npm run agent-skills -- validate skills/${entry.name} --strict`],
      });
    }
    const { name, version } = pkg.manifest;
    const was = published.get(`${name}@${version}`);
    if (was === undefined) continue; // a package/version absent from this baseline
    compared++;
    const now = computePackageIntegrity(pkg, hasher);
    if (was !== now) stale.push({ name, version, was, now });
  }
  if (stale.length > 0) {
    console.error(`error: ${stale.length} skill(s) changed without a version bump:`);
    for (const s of stale) {
      console.error(`  - ${s.name}@${s.version}`);
      console.error(`      published ${s.was}`);
      console.error(`      current   ${s.now}`);
    }
    console.error('');
    console.error('A published version is immutable. Bump the version in skill.yaml, then run:');
    console.error('  npm run registry:build');
    return ExitCode.FAILURE;
  }
  console.log(
    `version bumps: OK — ${compared} skill version(s) checked against the baseline; ${entries.length - compared} new package/version(s) absent from it`,
  );
  return ExitCode.OK;
}

try {
  process.exitCode = await check(options(process.argv.slice(2)));
} catch (error) {
  console.error(`error: ${error instanceof Error ? error.message : String(error)}`);
  if (isAgentSkillsError(error)) {
    for (const detail of error.details) console.error(`  ${detail}`);
    for (const hint of error.hints) console.error(`  Try: ${hint}`);
  }
  process.exitCode = exitCodeFor(error);
}
