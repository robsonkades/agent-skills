import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { posix } from 'node:path';
import { test } from 'node:test';
import { fileURLToPath, URL } from 'node:url';

import { decodeText, validateDirectory } from '@jvm-expert/core';
import { createValidationContext } from '../packages/cli/dist/container.js';

for (const [name, doc, count] of [
  ['java-language', 'java-language', 33],
  ['java-ddd', 'java-ddd-skills', 9],
  ['spring-boot', 'spring-boot', 10],
  ['gof-design-patterns', 'gof-design-patterns', 28],
  ['enterprise-application-architecture', 'enterprise-application-architecture', 21],
  ['architecture-governance', 'architecture-governance', 11],
  ['distributed-systems', 'distributed-systems', 45],
  ['database-performance', 'database-performance', 12],
  ['java-testing-strategy', 'java-testing-strategy', 6],
  ['engineering-workflow', 'engineering-workflow', 25],
  ['java-concurrency', 'java-concurrency', 23],
  ['jvm-memory-gc', 'jvm-memory-gc', 19],
  ['jvm-execution', 'jvm-execution', 18],
  ['java-performance', 'java-performance', 33],
  ['jvm-platform', 'jvm-platform', 12],
]) {
  test(`each ${name} migration route is usable from one installed entrypoint`, async () => {
    const context = createValidationContext();
    const root = fileURLToPath(new URL(`../skills/${name}/`, import.meta.url));
    const report = await validateDirectory(context, root, { strict: true });
    assert.deepEqual(report.issues, []);
    const { pkg } = report;
    assert.deepEqual(pkg.manifest.dependencies, []);
    const files = new Map(pkg.files.map(({ path, bytes }) => [path, bytes]));
    const migration = await readFile(new URL(`../docs/${doc}.md`, import.meta.url), 'utf8');
    const routes =
      /^\| `([\w-]+)` +\| +\[[^\]]+\]\(\.\.\/skills\/([\w-]+)\/(references\/[\w-]+\/guide\.md)\)/gm;
    const topics = new Set();
    const names = new Set();
    for (const [, old, owner, topic] of migration.matchAll(routes)) {
      assert.equal(owner, name);
      assert.ok(
        old === name || pkg.manifest.keywords.includes(old),
        `Missing search keyword ${old}`,
      );
      topics.add(topic);
      names.add(old);
    }
    assert.equal(topics.size, count);
    assert.equal(names.size, count);

    for (const adapter of context.agents.all()) {
      const installed = new Map(
        adapter
          .layoutFor(pkg)
          .entries.map((entry) => [entry.path, entry.content ?? files.get(entry.copyFrom)]),
      );
      const entries = [...installed.keys()].filter((path) => posix.basename(path) === 'SKILL.md');
      assert.deepEqual(entries, ['SKILL.md']);
      const start = decodeText(installed.get('SKILL.md'));
      for (const topic of topics) {
        assert.ok(start.includes(`](${topic})`), `${adapter.id} missing route to ${topic}`);
      }

      // Relative Markdown links start at the referring file. Inline resource paths
      // in commands and reading instructions start at the installed package root.
      const reached = new Set(entries);
      for (const file of reached) {
        if (!file.endsWith('.md')) continue;
        const content = decodeText(installed.get(file));
        const links =
          /\]\((?!<?https?:|#)([^)]+)\)|`((?:references|assets|scripts|examples)\/[^`]+)`|^\[[^\]\n]+\]: +(?!<?https?:)(\S+)/gm;
        for (const [, relative, absolute, definition] of content.matchAll(links)) {
          const target =
            absolute ?? posix.join(posix.dirname(file), (relative ?? definition).split('#')[0]);
          if (target.endsWith('/')) {
            assert.ok(
              [...installed.keys()].some((p) => p.startsWith(target)),
              `Missing directory ${target}`,
            );
            continue;
          }
          assert.ok(installed.has(target), `${adapter.id} ${file} points to missing ${target}`);
          reached.add(target);
        }
      }
      for (const path of files.keys()) {
        if (path.endsWith('.md'))
          assert.ok(reached.has(path), `${adapter.id} cannot reach ${path}`);
      }
    }
  });
}

test('DDD and enterprise application architecture include the same application base classes', async () => {
  const base = 'assets/application/src';
  const pkg = 'java/com/robsonkades/admin/catalogo/application';
  for (const type of ['UseCase', 'UnitUseCase', 'NullaryUseCase', 'UseCaseTest']) {
    const path = `${base}/${type.endsWith('Test') ? 'test' : 'main'}/${pkg}/${type}.java`;
    const source = (name) =>
      readFile(new URL(`../skills/${name}/${path}`, import.meta.url), 'utf8');
    assert.equal(
      await source('java-ddd'),
      await source('enterprise-application-architecture'),
      path,
    );
  }
});
