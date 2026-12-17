#!/usr/bin/env node
/**
 * Regenerates `registry/skills.yaml` from the packages under `skills/`.
 *
 * The index is a build artefact, not a hand-maintained file: integrity hashes must match the
 * package contents byte for byte, and keeping them in sync by hand is exactly the kind of job
 * that silently rots. CI runs this with `--check` and fails if the committed index has drifted.
 *
 *   node scripts/build-registry-index.mjs           # rewrite the index
 *   node scripts/build-registry-index.mjs --check   # verify it is up to date
 */
import { readFile, writeFile } from 'node:fs/promises';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

import {
  computePackageIntegrity,
  decodeText,
  satisfies,
  stringifyRegistryIndex,
} from '@jvm-expert/core';
import { NodeHasher } from '@jvm-expert/node';
import {
  inspectCatalog,
  printCatalogError,
  printCatalogValidation,
} from './catalog-validation.mjs';

const repoRoot = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const skillsDir = join(repoRoot, 'skills');
const indexPath = join(repoRoot, 'registry', 'skills.yaml');

const hasher = new NodeHasher();
const check = process.argv.includes('--check');

/**
 * Potential skill names in packaged Markdown. Presentation does not determine installation:
 * a table, prose handoff and depth ladder can all describe conditional companions. The catalog
 * check below requires known destinations to be declared, leaving their category to the manifest.
 */
function mentionedNames(pkg) {
  const names = new Set();
  for (const file of pkg.files) {
    if (!file.path.endsWith('.md')) continue;
    for (const match of decodeText(file.bytes).matchAll(/`([a-z0-9]+(?:-[a-z0-9]+)*)`/g))
      names.add(match[1]);
  }
  return names;
}

let catalog;
try {
  catalog = await inspectCatalog(skillsDir);
} catch (error) {
  process.exit(printCatalogError(error));
}
printCatalogValidation(catalog);
if (catalog.exitCode !== 0) process.exit(catalog.exitCode);
const skills = [];
const dependencyRefs = [];
const descriptionDrift = [];
const routingTargets = [];

for (const { report } of catalog.results) {
  const { pkg } = report;
  const { manifest } = pkg;

  // `validate` only warns about this, because a drifted description still installs and works.
  // For our own packages it is a defect: the manifest description is the one that ships, so a
  // divergent frontmatter one is text no agent reads — including any trigger clause in it.
  const collapse = (value) =>
    String(value ?? '')
      .replace(/\s+/g, ' ')
      .trim();
  const frontmatterDescription = pkg.document.frontmatter?.description;
  if (
    frontmatterDescription !== undefined &&
    collapse(frontmatterDescription) !== collapse(manifest.description)
  ) {
    descriptionDrift.push(manifest.name);
  }

  routingTargets.push({
    from: manifest.name,
    mentioned: mentionedNames(pkg),
    installed: new Set(
      [...(manifest.dependencies ?? []), ...(manifest.optionalDependencies ?? [])].map(
        (ref) => ref.name,
      ),
    ),
    suggested: new Set(manifest.suggests ?? []),
  });

  dependencyRefs.push(
    ...[...(manifest.dependencies ?? []), ...(manifest.optionalDependencies ?? [])].map((ref) => ({
      from: manifest.name,
      to: ref.name,
      range: ref.version,
      optional: !(manifest.dependencies ?? []).includes(ref),
    })),
  );

  skills.push({
    name: manifest.name,
    description: manifest.description.replace(/\s+/g, ' ').trim(),
    keywords: manifest.keywords,
    latest: manifest.version,
    versions: [
      {
        version: manifest.version,
        path: `skills/${manifest.name}`,
        integrity: computePackageIntegrity(pkg, hasher),
        deprecated: false,
      },
    ],
  });
}

if (descriptionDrift.length > 0) {
  console.error(
    `error: ${descriptionDrift.length} package(s) whose SKILL.md description differs from the manifest:`,
  );
  for (const name of descriptionDrift) console.error(`  - ${name}`);
  console.error('Only the manifest description ships. Make them identical.');
  process.exit(1);
}

// `validate` checks a package in isolation and never resolves a semver range, so a dependency
// pinned to a major that no longer exists reports "Valid" and only fails at install time. This
// index is the one place that sees every published version at once, so the range check lives
// here. It is how four skills stayed uninstallable without any check going red.
const published = new Map(skills.map((skill) => [skill.name, skill.latest]));
const unknownSuggestions = [];
for (const { from, suggested } of routingTargets) {
  for (const target of suggested) {
    if (!published.has(target)) {
      unknownSuggestions.push(`${from} suggests "${target}", which is not published`);
    }
  }
}
if (unknownSuggestions.length > 0) {
  console.error(`error: ${unknownSuggestions.length} suggestion(s) target unpublished skills:`);
  for (const line of unknownSuggestions) console.error(`  - ${line}`);
  console.error('Remove each stale suggestion or publish the named skill.');
  process.exit(1);
}

const unresolvable = [];
for (const ref of dependencyRefs) {
  const version = published.get(ref.to);
  if (version === undefined) {
    if (!ref.optional)
      unresolvable.push(`${ref.from} depends on "${ref.to}", which is not published`);
    continue;
  }
  if (!satisfies(version, ref.range)) {
    unresolvable.push(
      `${ref.from} requires ${ref.to}@${ref.range}, but the only published version is ${version}`,
    );
  }
}
if (unresolvable.length > 0) {
  console.error(`error: ${unresolvable.length} dependency range(s) cannot be satisfied:`);
  for (const line of unresolvable) console.error(`  - ${line}`);
  console.error('Widen the range in the dependent manifest, or publish a matching version.');
  process.exit(1);
}

// The single-version catalog's required and available optional dependency edges must be acyclic.
// Suggestions are not dependency edges: reciprocal suggestions and a companion that depends on
// its suggesting origin do not create a cycle by themselves.
const installEdges = new Map(routingTargets.map((entry) => [entry.from, entry.installed]));
const reaches = (from, to) => {
  const seen = new Set([from]);
  const queue = [from];
  while (queue.length > 0) {
    const current = queue.pop();
    if (current === to) return true;
    for (const next of installEdges.get(current) ?? []) {
      if (!seen.has(next)) {
        seen.add(next);
        queue.push(next);
      }
    }
  }
  return false;
};

const cyclicDependencies = dependencyRefs.filter(
  (ref) => published.has(ref.to) && reaches(ref.to, ref.from),
);
if (cyclicDependencies.length > 0) {
  console.error(
    `error: ${cyclicDependencies.length} dependency edge(s) participate in a dependency cycle:`,
  );
  for (const { from, to } of cyclicDependencies) console.error(`  - ${from} -> ${to}`);
  console.error(
    'Remove the dependency cycle; use suggests only for genuinely conditional companions.',
  );
  process.exit(1);
}

const undeclaredReferences = [];
for (const { from, mentioned, installed, suggested } of routingTargets) {
  for (const target of mentioned) {
    if (target === from || !published.has(target)) continue;
    if (installed.has(target) || suggested.has(target)) continue;
    undeclaredReferences.push(`${from} points at "${target}" without declaring or suggesting it`);
  }
}
if (undeclaredReferences.length > 0) {
  console.error(`error: ${undeclaredReferences.length} document reference(s) are not declared:`);
  for (const line of undeclaredReferences) console.error(`  - ${line}`);
  console.error(
    'Declare each under `dependencies`, `optionalDependencies` or `suggests` according to its contract, or stop naming it.',
  );
  process.exit(1);
}

const rendered = stringifyRegistryIndex({
  schemaVersion: 1,
  name: 'official',
  skills,
});

const header = [
  '# Generated by scripts/build-registry-index.mjs — do not edit by hand.',
  '# Run `npm run registry:build` after changing anything under skills/.',
  '',
].join('\n');

const document = header + rendered;

if (check) {
  const current = await readFile(indexPath, 'utf8').catch(() => '');
  if (current !== document) {
    console.error('error: registry/skills.yaml is out of date. Run: npm run registry:build');
    process.exit(1);
  }
  console.log(`registry/skills.yaml is up to date (${skills.length} skills)`);
} else {
  await writeFile(indexPath, document);
  console.log(`Wrote registry/skills.yaml with ${skills.length} skills`);
}
