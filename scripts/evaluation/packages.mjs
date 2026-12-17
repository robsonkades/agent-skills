/** Freeze a bounded, required-only local dependency closure, then verify it without live sources. */
import { Buffer } from 'node:buffer';
import { join } from 'node:path';
import { isDeepStrictEqual } from 'node:util';
import { assertValidSkillName, ErrorCode, validateDirectory } from '@jvm-expert/core';
import {
  createEvaluationResolver,
  createValidationContext,
} from '../../packages/cli/dist/container.js';
import { bounded, fail, readRegular, records, snapshot } from './files.mjs';

const MAX_PACKAGES = 64;
const registry = 'evaluation-local-snapshot';
const prefixFor = (name, target) => (name === target ? 'skill/' : `dependencies/${name}/`);

/** Optional dependencies and suggestions are deliberately outside this experiment's treatment. */
async function resolveRequired(target, load) {
  const resolver = createEvaluationResolver({
    async listVersions(name) {
      const { pkg } = await load(name);
      return { registry, versions: [{ version: pkg.manifest.version, deprecated: false }] };
    },
    async loadManifest(name, version, selectedRegistry) {
      const { pkg } = await load(name);
      if (selectedRegistry !== registry || version !== pkg.manifest.version)
        fail('Resolution source changed');
      return { ...pkg.manifest, optionalDependencies: [] };
    },
  });
  return (await resolver.resolve([{ name: target.name, range: target.version }])).order;
}

async function loadSnapshot(context, directory, name, { frozen = false } = {}) {
  assertValidSkillName(name);
  // Check the entry and every relative parent before the production loader reads any package files.
  await readRegular(directory, 'skill.yaml');
  const validated = await validateDirectory(context, directory, {
    strict: true,
    ...(frozen ? { directoryName: name } : {}),
  });
  const pkg = validated.pkg;
  if (pkg.manifest.name !== name) fail('The supplied skill does not own this case or dependency');
  if (!validated.ok)
    fail(`Invalid skill snapshot: ${validated.errors.map((issue) => issue.message).join('; ')}`);
  if (pkg.manifest.kind !== 'skill') fail('Evaluation snapshots accept skill packages only');
  const files = new Map();
  for (const file of pkg.files) {
    const content = await readRegular(validated.directory, file.path);
    if (!content.equals(Buffer.from(file.bytes))) fail('Skill source changed during validation');
    files.set(file.path, content);
    bounded(files);
  }
  return {
    pkg,
    files,
    identity: { name, version: pkg.manifest.version, sourceSnapshot: snapshot(files) },
  };
}

export async function freezePackages(targetName, targetDirectory, dependencyDirectory) {
  const context = createValidationContext();
  const target = await loadSnapshot(context, targetDirectory, targetName);
  const packages = new Map([[targetName, target]]);
  const packageFiles = new Map();
  const addFiles = (name, loaded) => {
    for (const [path, bytes] of loaded.files)
      packageFiles.set(`${prefixFor(name, targetName)}${path}`, bytes);
    bounded(packageFiles);
  };
  addFiles(targetName, target);
  const load = async (name) => {
    assertValidSkillName(name);
    if (!packages.has(name)) {
      if (packages.size >= MAX_PACKAGES)
        fail(`Dependency closure exceeds ${MAX_PACKAGES} packages`);
      // Validate relative parents against the selected catalog, including linked package roots.
      await readRegular(dependencyDirectory, `${name}/skill.yaml`);
      const loaded = await loadSnapshot(context, join(dependencyDirectory, name), name);
      packages.set(name, loaded);
      addFiles(name, loaded);
    }
    return packages.get(name);
  };
  const order = await resolveRequired(target.identity, load);
  return {
    skill: target.identity,
    files: packageFiles,
    closure: {
      policy: 'required-only',
      packages: order.map((item) => packages.get(item.name).identity),
      sourceSnapshot: snapshot(packageFiles),
    },
  };
}

export function emptyClosure() {
  return { policy: 'required-only', packages: [], sourceSnapshot: snapshot(new Map()) };
}

/** Legacy v1 records remain assessable, but cannot be executed without re-preparation. */
export async function verifyFrozenPackages(runDirectory, run, actorFiles) {
  const closure = run.packageClosure;
  if (closure === undefined) return null;
  const allFiles = new Map(
    [...actorFiles].filter(
      ([path]) => path.startsWith('skill/') || path.startsWith('dependencies/'),
    ),
  );
  if (snapshot(allFiles) !== closure.sourceSnapshot) fail('Frozen package closure changed');
  if (run.skill === null) {
    if (closure.packages.length !== 0 || allFiles.size !== 0)
      fail('The no-skill condition contains package inputs');
    return [];
  }
  const context = createValidationContext();
  const packages = new Map();
  const accounted = new Set();
  for (const identity of closure.packages) {
    assertValidSkillName(identity.name);
    if (packages.has(identity.name)) fail('Duplicate package in frozen dependency closure');
    const prefix = prefixFor(identity.name, run.skill.name);
    const files = new Map(
      [...allFiles]
        .filter(([path]) => path.startsWith(prefix))
        .map(([path, bytes]) => [path.slice(prefix.length), bytes]),
    );
    if (snapshot(files) !== identity.sourceSnapshot)
      fail(`Frozen package changed: ${identity.name}`);
    const loaded = await loadSnapshot(context, join(runDirectory, 'actor', prefix), identity.name, {
      frozen: true,
    });
    if (
      !isDeepStrictEqual(loaded.identity, identity) ||
      !isDeepStrictEqual(records(loaded.files), records(files))
    )
      fail(`Frozen package identity or declared files differ: ${identity.name}`);
    for (const path of files.keys()) accounted.add(`${prefix}${path}`);
    packages.set(identity.name, loaded);
  }
  if (accounted.size !== allFiles.size) fail('Unlisted files in frozen package closure');
  if (!isDeepStrictEqual(packages.get(run.skill.name)?.identity, run.skill))
    fail('The target differs from its frozen package closure');
  const order = await resolveRequired(run.skill, async (name) => {
    const loaded = packages.get(name);
    if (loaded === undefined)
      fail(
        `Required dependency is absent from the frozen closure: ${name}`,
        ErrorCode.DEPENDENCY_CONFLICT,
      );
    return loaded;
  });
  if (
    !isDeepStrictEqual(
      order.map((item) => item.name),
      closure.packages.map((item) => item.name),
    )
  )
    fail('Frozen package list is not the exact dependency-first closure');
  return order.map((resolved) => ({
    ...packages.get(resolved.name),
    requiredBy: resolved.requiredBy,
  }));
}
