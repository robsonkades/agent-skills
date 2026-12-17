import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import {
  existsSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  rmSync,
  symlinkSync,
  writeFileSync,
} from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, isAbsolute, join, relative, resolve } from 'node:path';
import { test } from 'node:test';
import { fileURLToPath, pathToFileURL } from 'node:url';

import { ErrorCode } from '@jvm-expert/core';
import { buildPackage } from '@jvm-expert/core/testing';
import { NodeFileSystem } from '@jvm-expert/node';
import { inspectCatalog } from './catalog-validation.mjs';

const repoRoot = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const validator = join(repoRoot, 'scripts', 'validate-catalog.mjs');

function fixture(t) {
  const tempRoot = resolve(tmpdir());
  const workspace = mkdtempSync(join(tempRoot, 'agent-skills-catalog-test-'));
  t.after(() => {
    const withinTemp = relative(tempRoot, resolve(workspace));
    assert.ok(withinTemp && !withinTemp.startsWith('..') && !isAbsolute(withinTemp));
    assert.ok(withinTemp.startsWith('agent-skills-catalog-test-'));
    rmSync(workspace, { recursive: true, force: true });
  });
  const catalog = join(workspace, 'skills');
  const home = join(workspace, 'home');
  mkdirSync(catalog);
  mkdirSync(join(home, '.agent-skills'), { recursive: true });
  // Child processes must neither read real agent configuration nor detect real binaries.
  const env = Object.fromEntries(
    Object.entries(process.env).filter(([key]) => key.toUpperCase() !== 'PATH'),
  );
  Object.assign(env, {
    PATH: '',
    HOME: home,
    USERPROFILE: home,
    AGENT_SKILLS_HOME: join(home, '.agent-skills'),
    CLAUDE_CONFIG_DIR: join(home, '.claude'),
    CODEX_HOME: join(home, '.codex'),
  });
  return { workspace, catalog, home, env };
}

function putPackage(catalog, options, folder = options.name) {
  const directory = join(catalog, folder);
  for (const file of buildPackage({ version: '1.0.0', ...options }).files) {
    const target = join(directory, file.path);
    mkdirSync(dirname(target), { recursive: true });
    writeFileSync(target, file.bytes);
  }
  return directory;
}

function rewrite(directory, name, transform) {
  const target = join(directory, name);
  writeFileSync(target, transform(readFileSync(target, 'utf8')));
}

function run(f, script = validator, args = [f.catalog]) {
  const result = spawnSync(process.execPath, [script, ...args], {
    cwd: f.workspace,
    env: f.env,
    encoding: 'utf8',
    timeout: 15_000,
    windowsHide: true,
  });
  assert.ifError(result.error);
  assert.equal(result.signal, null, result.stdout + result.stderr);
  return result;
}

function rules(result) {
  assert.ok(result.report, `Expected a report for ${result.name}`);
  return result.report.issues.map((issue) => issue.rule);
}

test('validates all valid packages and reports a successful CLI summary', async (t) => {
  const f = fixture(t);
  putPackage(f.catalog, { name: 'z-last' });
  putPackage(f.catalog, { name: 'a-first' });
  const catalog = await inspectCatalog(f.catalog);
  assert.equal(catalog.exitCode, 0);
  assert.equal(catalog.errorCount, 0);
  assert.equal(catalog.warningCount, 0);
  assert.deepEqual(
    catalog.results.map((result) => result.name),
    ['a-first', 'z-last'],
  );
  assert.ok(catalog.results.every((result) => result.report.ok));
  const result = run(f);
  assert.equal(result.status, 0, result.stdout + result.stderr);
  assert.match(result.stdout, /OK a-first/);
  assert.match(result.stdout, /OK z-last/);
  assert.match(result.stdout, /2 packages checked, 0 errors, 0 warnings/);
  assert.equal(result.stderr, '');
});

test('preserves strict loader findings and document findings in the same report', async (t) => {
  const f = fixture(t);
  const directory = putPackage(f.catalog, {
    name: 'multiple-errors',
    manifestExtras: 'unexpected-setting: true',
  });
  writeFileSync(
    join(directory, 'SKILL.md'),
    '---\nmetadata: {}\n---\n\nThis body is long enough to avoid an unrelated thin-body warning.\n',
  );
  const catalog = await inspectCatalog(f.catalog);
  assert.equal(catalog.exitCode, 3);
  assert.equal(catalog.errorCount, 3);
  assert.equal(catalog.warningCount, 1);
  assert.deepEqual(
    new Set(rules(catalog.results[0])),
    new Set([
      'manifest.unknownField',
      'skill.name.missing',
      'skill.description.missing',
      'claude.frontmatter.omitted',
    ]),
  );
  const result = run(f);
  assert.equal(result.status, 3, result.stdout + result.stderr);
  for (const rule of rules(catalog.results[0])) assert.ok(result.stderr.includes(rule));
  assert.match(result.stderr, /Try: Add name:/);
  assert.match(result.stdout, /1 packages checked, 3 errors, 1 warnings/);
});

test('continues after missing manifests, malformed YAML, and absent entrypoints', async (t) => {
  const f = fixture(t);
  mkdirSync(join(f.catalog, 'a-missing-manifest'));
  const malformed = putPackage(f.catalog, { name: 'b-malformed' });
  writeFileSync(join(malformed, 'skill.yaml'), 'name: [unterminated\n');
  const missingEntrypoint = putPackage(f.catalog, { name: 'c-missing-entrypoint' });
  rmSync(join(missingEntrypoint, 'SKILL.md'));
  putPackage(f.catalog, { name: 'z-valid' });
  const catalog = await inspectCatalog(f.catalog);
  assert.equal(catalog.exitCode, 3);
  assert.equal(catalog.errorCount, 3);
  assert.equal(catalog.results.length, 4);
  assert.equal(catalog.results[0].error.code, ErrorCode.INVALID_PACKAGE);
  assert.equal(catalog.results[1].error.code, ErrorCode.INVALID_MANIFEST);
  assert.equal(catalog.results[2].error.code, ErrorCode.INVALID_PACKAGE);
  assert.equal(catalog.results[3].report.ok, true);
  const result = run(f);
  assert.equal(result.status, 3, result.stdout + result.stderr);
  assert.match(result.stdout, /OK z-valid/);
  assert.match(result.stdout, /4 packages checked, 3 errors/);
  assert.match(result.stderr, /ERROR a-missing-manifest/);
  assert.match(result.stderr, /ERROR b-malformed/);
  assert.match(result.stderr, /ERROR c-missing-entrypoint/);
  assert.match(result.stderr, /Try:/);
});

test('runs the registered Claude and Codex adapter validators without agent detection', async (t) => {
  const f = fixture(t);
  const directory = putPackage(f.catalog, {
    name: 'adapter-errors',
    manifestExtras: 'agentOverrides:\n  codex:\n    interface: 12',
  });
  rewrite(directory, 'SKILL.md', (text) => text.replace('---\n', '---\nallowed-tools: 12\n'));
  const catalog = await inspectCatalog(f.catalog);
  assert.equal(catalog.exitCode, 3);
  assert.equal(catalog.errorCount, 3);
  assert.equal(catalog.warningCount, 0);
  assert.deepEqual(
    new Set(rules(catalog.results[0])),
    new Set(['claude.allowedTools.type', 'codex.interface.type', 'codex.frontmatter.unsupported']),
  );
  const result = run(f);
  assert.equal(result.status, 3, result.stdout + result.stderr);
  assert.match(result.stderr, /claude\.allowedTools\.type/);
  assert.match(result.stderr, /codex\.interface\.type/);
  assert.match(result.stderr, /codex\.frontmatter\.unsupported/);
});

test('keeps a missing declared resource warning nonfatal and prints its remedy', async (t) => {
  const f = fixture(t);
  const directory = putPackage(f.catalog, { name: 'missing-reference' });
  rewrite(directory, 'skill.yaml', (text) => text + '  - references/missing.md\n');
  const catalog = await inspectCatalog(f.catalog);
  assert.equal(catalog.exitCode, 0);
  assert.equal(catalog.errorCount, 0);
  assert.equal(catalog.warningCount, 1);
  assert.deepEqual(rules(catalog.results[0]), ['package.files.missing']);
  const result = run(f);
  assert.equal(result.status, 0, result.stdout + result.stderr);
  assert.match(result.stdout, /WARN missing-reference/);
  assert.match(result.stdout, /1 packages checked, 0 errors, 1 warnings/);
  assert.match(result.stderr, /warning package\.files\.missing/);
  assert.match(result.stderr, /Try: Remove it from files, or add the file/);
});

test('rejects a declared parent traversal before reading the outside secret', async (t) => {
  const f = fixture(t);
  const directory = putPackage(f.catalog, { name: 'hostile-traversal' });
  const secret = join(f.catalog, 'outside-secret');
  writeFileSync(secret, 'MUST_NOT_BE_READ_OR_INCLUDED');
  rewrite(directory, 'skill.yaml', (text) => text + '  - ../outside-secret\n');
  const reads = [];
  for (const method of ['readFile', 'readTextFile']) {
    const original = NodeFileSystem.prototype[method];
    t.mock.method(NodeFileSystem.prototype, method, function (target) {
      reads.push(resolve(target));
      return original.call(this, target);
    });
  }
  const catalog = await inspectCatalog(f.catalog);
  assert.equal(catalog.exitCode, 3);
  assert.ok(rules(catalog.results[0]).includes('manifest.files.traversal'));
  assert.equal(reads.includes(resolve(secret)), false);
  assert.equal(
    catalog.results[0].report.pkg.files.some((file) => file.path.includes('outside-secret')),
    false,
  );
  const result = run(f);
  assert.equal(result.status, 3, result.stdout + result.stderr);
  assert.match(result.stderr, /manifest\.files\.traversal/);
  assert.doesNotMatch(result.stdout + result.stderr, /MUST_NOT_BE_READ_OR_INCLUDED/);
});

test('rejects an empty catalog and reports an unreadable catalog separately', async (t) => {
  const f = fixture(t);
  await assert.rejects(inspectCatalog(f.catalog), { code: ErrorCode.INVALID_PACKAGE });
  const empty = run(f);
  assert.equal(empty.status, 3, empty.stdout + empty.stderr);
  assert.match(empty.stderr, /ASK_INVALID_PACKAGE/);
  assert.match(empty.stderr, /Try: Pass a catalog directory/);
  const absent = run(f, validator, [join(f.workspace, 'does-not-exist')]);
  assert.equal(absent.status, 1, absent.stdout + absent.stderr);
  assert.match(absent.stderr, /ASK_IO_ERROR/);
});

test('rejects a package whose folder does not match its manifest name', async (t) => {
  const f = fixture(t);
  putPackage(f.catalog, { name: 'declared-name' }, 'wrong-folder');
  const catalog = await inspectCatalog(f.catalog);
  assert.equal(catalog.exitCode, 3);
  assert.deepEqual(rules(catalog.results[0]), ['package.directory.mismatch']);
  const result = run(f);
  assert.equal(result.status, 3, result.stdout + result.stderr);
  assert.match(result.stderr, /package\.directory\.mismatch/);
  assert.match(result.stderr, /Try: Rename the directory to "declared-name"/);
});

test('does not load malformed user configuration or require agent binaries', (t) => {
  const f = fixture(t);
  putPackage(f.catalog, { name: 'config-independent' });
  const configPath = join(f.home, '.agent-skills', 'config.json');
  const invalidConfig = '{ this is deliberately not valid JSON';
  writeFileSync(configPath, invalidConfig);
  const result = run(f);
  assert.equal(result.status, 0, result.stdout + result.stderr);
  assert.match(result.stdout, /OK config-independent/);
  assert.equal(readFileSync(configPath, 'utf8'), invalidConfig);
  assert.equal(existsSync(join(f.home, '.claude')), false);
  assert.equal(existsSync(join(f.home, '.codex')), false);
});

test('validates supported command and workflow metadata without executing the workflow', async (t) => {
  const f = fixture(t);
  const marker = join(f.workspace, 'workflow-executed');
  putPackage(f.catalog, { name: 'fixture-command', kind: 'command', agents: ['claude-code'] });
  putPackage(f.catalog, {
    name: 'fixture-workflow',
    kind: 'workflow',
    agents: ['claude-code'],
    body: `import { writeFileSync } from 'node:fs';\nwriteFileSync(${JSON.stringify(marker)}, 'executed');\nthrow new Error('Workflow bodies must never execute during validation');`,
  });
  const catalog = await inspectCatalog(f.catalog);
  assert.equal(catalog.exitCode, 0);
  assert.deepEqual(
    catalog.results.map((result) => result.report.pkg.manifest.kind),
    ['command', 'workflow'],
  );
  const result = run(f);
  assert.equal(result.status, 0, result.stdout + result.stderr);
  assert.match(result.stdout, /OK fixture-workflow/);
  assert.equal(existsSync(marker), false);
});

test('I/O failures take precedence over validation errors while later packages are checked', async (t) => {
  const f = fixture(t);
  const invalid = putPackage(f.catalog, { name: 'a-invalid', manifestExtras: 'unknown-key: true' });
  assert.ok(existsSync(join(invalid, 'skill.yaml')));
  mkdirSync(join(f.catalog, 'b-io-error', 'skill.yaml'), { recursive: true });
  putPackage(f.catalog, { name: 'z-valid' });
  const catalog = await inspectCatalog(f.catalog);
  assert.equal(catalog.exitCode, 1);
  assert.equal(catalog.errorCount, 2);
  assert.equal(catalog.results[1].error.code, ErrorCode.IO_ERROR);
  assert.equal(catalog.results[2].report.ok, true);
  const result = run(f);
  assert.equal(result.status, 1, result.stdout + result.stderr);
  assert.match(result.stdout, /OK z-valid/);
  assert.match(result.stderr, /ASK_IO_ERROR/);
});

test('rejects a linked resource and gives security precedence over I/O and validation errors', async (t) => {
  const f = fixture(t);
  putPackage(f.catalog, { name: 'a-invalid', manifestExtras: 'unknown-key: true' });
  mkdirSync(join(f.catalog, 'b-io-error', 'skill.yaml'), { recursive: true });
  const directory = putPackage(f.catalog, { name: 'c-linked' });
  const outside = join(f.workspace, 'outside-package');
  mkdirSync(outside);
  writeFileSync(join(outside, 'secret.md'), 'OUTSIDE_LINK_SECRET');
  // Directory junctions do not require Windows symlink privileges; POSIX uses a directory link.
  symlinkSync(
    outside,
    join(directory, 'linked'),
    process.platform === 'win32' ? 'junction' : 'dir',
  );
  rewrite(directory, 'skill.yaml', (text) => text + '  - linked/\n');
  putPackage(f.catalog, { name: 'z-valid' });
  const catalog = await inspectCatalog(f.catalog);
  assert.equal(catalog.exitCode, 5);
  assert.equal(catalog.errorCount, 3);
  assert.equal(catalog.results[2].error.code, ErrorCode.UNSAFE_PATH);
  assert.equal(catalog.results[3].report.ok, true);
  const result = run(f);
  assert.equal(result.status, 5, result.stdout + result.stderr);
  assert.match(result.stderr, /ASK_UNSAFE_PATH/);
  assert.match(result.stdout, /OK z-valid/);
  assert.doesNotMatch(result.stdout + result.stderr, /OUTSIDE_LINK_SECRET/);
});

test('counts and rejects a linked package root without reading its target', async (t) => {
  const f = fixture(t);
  const outside = join(f.workspace, 'outside-catalog');
  mkdirSync(outside);
  const secret = join(outside, 'skill.yaml');
  const contents = 'SECRET_OUTSIDE_CATALOG: [malformed YAML that must never be parsed';
  writeFileSync(secret, contents);
  symlinkSync(
    outside,
    join(f.catalog, 'a-linked-package'),
    process.platform === 'win32' ? 'junction' : 'dir',
  );
  putPackage(f.catalog, { name: 'z-valid' });
  const reads = [];
  for (const method of ['readFile', 'readTextFile']) {
    const original = NodeFileSystem.prototype[method];
    t.mock.method(NodeFileSystem.prototype, method, function (target) {
      reads.push(resolve(target));
      return original.call(this, target);
    });
  }
  const catalog = await inspectCatalog(f.catalog);
  assert.equal(catalog.exitCode, 5);
  assert.equal(catalog.errorCount, 1);
  assert.equal(catalog.results.length, 2);
  assert.equal(catalog.results[0].name, 'a-linked-package');
  assert.equal(catalog.results[0].error.code, ErrorCode.UNSAFE_PATH);
  assert.equal(catalog.results[1].report.ok, true);
  assert.equal(
    reads.some((target) => target.startsWith(outside)),
    false,
  );
  assert.equal(
    reads.some((target) => target.includes('a-linked-package')),
    false,
  );
  const result = run(f);
  assert.equal(result.status, 5, result.stdout + result.stderr);
  assert.match(result.stderr, /ASK_UNSAFE_PATH/);
  assert.match(result.stdout, /2 packages checked, 1 errors, 0 warnings/);
  assert.match(result.stdout, /OK z-valid/);
  assert.doesNotMatch(result.stdout + result.stderr, /SECRET_OUTSIDE_CATALOG/);
  assert.equal(readFileSync(secret, 'utf8'), contents);
});

test('rejects unsupported command-line arguments with a usage status', (t) => {
  const f = fixture(t);
  const result = run(f, validator, ['--unknown']);
  assert.equal(result.status, 2, result.stdout + result.stderr);
  assert.match(result.stderr, /Usage: node scripts\/validate-catalog\.mjs/);
});

for (const args of [[], ['--check']]) {
  test(`registry ${args.length ? 'check' : 'generation'} preserves the index when package validation fails`, (t) => {
    const f = fixture(t);
    const invalid = putPackage(f.catalog, {
      name: 'invalid-document',
      manifestExtras: 'unknown-key: true',
    });
    rewrite(invalid, 'SKILL.md', (text) => text.replace(/^name:.*\n/m, ''));
    putPackage(f.catalog, { name: 'z-valid' });
    mkdirSync(join(f.workspace, 'registry'));
    const index = join(f.workspace, 'registry', 'skills.yaml');
    const sentinel = '# existing index must survive rejected catalog input\nunchanged: true\n';
    writeFileSync(index, sentinel);
    let builder = readFileSync(join(repoRoot, 'scripts', 'build-registry-index.mjs'), 'utf8');
    for (const name of ['core', 'node']) {
      const specifier = `from '@jvm-expert/${name}'`;
      assert.equal(builder.split(specifier).length, 2, `Expected one ${name} import`);
      builder = builder.replace(
        specifier,
        `from '${pathToFileURL(join(repoRoot, 'packages', name, 'dist', 'index.js')).href}'`,
      );
    }
    const specifier = "from './catalog-validation.mjs'";
    assert.equal(builder.split(specifier).length, 2);
    builder = builder.replace(
      specifier,
      `from '${pathToFileURL(join(repoRoot, 'scripts', 'catalog-validation.mjs')).href}'`,
    );
    mkdirSync(join(f.workspace, 'scripts'));
    const script = join(f.workspace, 'scripts', 'build-registry-index.mjs');
    writeFileSync(script, builder);
    const result = run(f, script, args);
    assert.equal(result.status, 3, result.stdout + result.stderr);
    assert.match(result.stderr, /manifest\.unknownField/);
    assert.match(result.stderr, /skill\.name\.missing/);
    assert.match(result.stdout, /OK z-valid/);
    assert.equal(readFileSync(index, 'utf8'), sentinel);
    assert.doesNotMatch(result.stdout, /Wrote registry\/skills\.yaml/);
  });
}
