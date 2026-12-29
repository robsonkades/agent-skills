import assert from 'node:assert/strict';
import { readdir, readFile } from 'node:fs/promises';
import { posix } from 'node:path';
import { test } from 'node:test';
import { fileURLToPath, URL } from 'node:url';
import { TextEncoder } from 'node:util';
import { decodeText, validateDirectory } from '@jvm-expert/core';
import { NodeFileSystem, NodeHasher } from '@jvm-expert/node';
import { LocalRegistry } from '@jvm-expert/registry';
import { createValidationContext } from '../packages/cli/dist/container.js';
import { verifyCases } from '../skills/architecture/scripts/check-contracts.mjs';

const root = new URL('../skills/', import.meta.url);
const domains = (await readdir(root, { withFileTypes: true }))
  .filter((e) => e.isDirectory())
  .map((e) => e.name);

// A technical noun, Java import or migration alias is not a skill invocation.
function assertIsolated(text, peers, path) {
  assert.doesNotMatch(text, /\.\.[/\\]/, path);
  if (path.endsWith('.mjs')) assert.doesNotMatch(text, /['"`]\.\.['"`]/, path);
  const names = peers.join('|');
  assert.doesNotMatch(
    text,
    new RegExp('(?:`(?:' + names + ')`|(?:skills/|\\$)(?:' + names + ')(?:/|\\b))'),
    path,
  );
  if (!path.endsWith('.md') && path !== 'skill.yaml') return;
  const prose = text.replace(/\s+/g, ' ');
  assert.doesNotMatch(
    prose,
    /\b(?:companion (?:package|skill)s?|optional skills?|(?:relevant|appropriate|owning|respective|implementation) specialists?|use the appropriate skill)\b/i,
    path,
  );
  assert.doesNotMatch(
    prose,
    new RegExp(
      '\\b(?:hand off to|defer to|delegate to|route to|invoke|consult|use) (?:the )?(?:' +
        names +
        ') (?:skill|package)\\b',
      'i',
    ),
    path,
  );
}

function checkRoutes(files) {
  const reached = new Set(['SKILL.md']);
  for (const path of reached) {
    if (!path.endsWith('.md')) continue;
    const text = decodeText(files.get(path));
    const links =
      /\]\((?!<?https?:)([^)]+)\)|`((?:references|assets|scripts)\/[^\s`]+)`|^\[[^\]\n]+\]: +(?!<?https?:)(\S+)/gm;
    for (const [, link, fromRoot, definition] of text.matchAll(links)) {
      const [relative, fragment] = (fromRoot ?? link ?? definition).split('#');
      const target = fromRoot
        ? relative
        : relative
          ? posix.join(posix.dirname(path), relative)
          : path;
      assert.ok(files.has(target), path + ' missing ' + target);
      if (fragment) {
        const heads = [...decodeText(files.get(target)).matchAll(/^#+ +(.+)$/gm)].map((m) =>
          m[1]
            .trim()
            .toLowerCase()
            .replace(/[^\w -]/g, '')
            .replaceAll(' ', '-'),
        );
        assert.equal(
          heads.filter((head) => head === fragment).length,
          1,
          path + ' needs a unique target for ' + fragment,
        );
      }
      reached.add(target);
    }
  }
  // Only an explicitly selected Maven fixture can consume its POM and source tree.
  for (const file of files.keys()) {
    if (reached.has(file) || file === 'skill.yaml' || file === 'agents/openai.yaml') continue;
    const fixture = /^(assets\/[^/]+)\/(?:pom\.xml$|src\/)/.exec(file)?.[1];
    assert.ok(
      fixture &&
        files.has(fixture + '/pom.xml') &&
        (reached.has(fixture + '/README.md') || reached.has(fixture + '/pom.xml')),
      'No consumer for ' + file,
    );
  }
}

for (const domain of domains) {
  test(domain + ' standalone routes survive both projections', async () => {
    const context = createValidationContext();
    const { pkg, issues } = await validateDirectory(
      context,
      fileURLToPath(new URL(domain + '/', root)),
      { strict: true },
    );
    assert.deepEqual(issues, []);
    const { manifest, document } = pkg;
    assert.equal(manifest.name, domain);
    assert.equal(document.frontmatter.name, domain);
    assert.equal(document.frontmatter.description, manifest.description);
    assert.match(manifest.description, /Do NOT use for /);
    for (const field of ['dependencies', 'optionalDependencies', 'suggests'])
      assert.deepEqual(manifest[field] ?? [], []);
    const peers = domains.filter((name) => name !== domain);
    for (const name of peers)
      assert.ok(!manifest.keywords.includes(name), domain + ' advertises ' + name);
    const files = new Map(pkg.files.map(({ path, bytes }) => [path, bytes]));
    for (const [path, bytes] of files) assertIsolated(decodeText(bytes), peers, path);
    const source = decodeText(files.get('SKILL.md'));
    assert.ok(source.trimEnd().split(/\r?\n/).length <= 150);
    checkRoutes(files);
    for (const adapter of context.agents.all()) {
      const projected = new Map(
        adapter
          .layoutFor(pkg)
          .entries.map((entry) => [entry.path, entry.content ?? files.get(entry.copyFrom)]),
      );
      for (const [path, bytes] of projected) assertIsolated(decodeText(bytes), peers, path);
      checkRoutes(projected);
    }
  });
}

test('rejects parent paths and handoffs but permits code and historical names', () => {
  for (const bad of [
    '../local.md',
    '..\\other',
    'Use `java`',
    'Route to java skill',
    'Use Java skill',
    'Defer to the Java package',
    'skills/java/SKILL.md',
    'Use the appropriate specialist',
  ]) {
    assert.throws(() => assertIsolated(bad, ['java'], 'SKILL.md'), assert.AssertionError);
  }
  assertIsolated('import java.util.List; java-ddd', ['java'], 'SKILL.md');
  assert.throws(
    () => assertIsolated("join(base, '..', 'asset')", ['java'], 'scripts/probe.mjs'),
    assert.AssertionError,
  );
});

test('rejects missing, ambiguous and unconsumed resources even behind a selector', () => {
  const files = new Map([['SKILL.md', new TextEncoder().encode('[Start](references/route.md)')]]);
  const check = () => checkRoutes(files);
  const add = (path, text) => files.set(path, new TextEncoder().encode(text));
  assert.throws(check, /missing references/);
  add('references/route.md', '[Rule](rule.md#check)');
  add('references/rule.md', '# Other');
  assert.throws(check, /unique target/);
  add('references/rule.md', '# Check\n# Check');
  assert.throws(check, /unique target/);
  add('references/rule.md', '# Check');
  check();
  add('assets/unused.txt', 'unused');
  assert.throws(check, /No consumer/);
});

test('iterator report must cover every expected identity exactly once', async () => {
  const template = await readFile(
    new URL('architecture/scripts/IteratorContractCheck.java.template', root),
    'utf8',
  );
  const cases = [...template.matchAll(/^ +check\("(.+?)",/gm)].map((m) => 'PASS ' + m[1]);
  const summary =
    'PASS 18 technical contract cases; fake transport/deadline; no remote or benchmark claims';
  const report = (rows) => verifyCases([...rows, summary].join('\n'));
  assert.equal(report(cases), 18);
  assert.throws(() => report(cases.slice(1)), assert.AssertionError);
  assert.throws(() => report([cases[1], ...cases.slice(1)]), assert.AssertionError);
});

test('each discovery keyword and historical alias selects its owner first', async () => {
  const registry = new LocalRegistry({
    name: 'official',
    root: fileURLToPath(new URL('../', import.meta.url)),
    fs: new NodeFileSystem(),
    hasher: new NodeHasher(),
  });
  const catalog = await registry.search({ text: '' });
  assert.deepEqual(catalog.map((entry) => entry.name).sort(), [...domains].sort());
  const owners = new Map();
  for (const { name, keywords } of catalog) {
    for (const keyword of keywords) {
      const term = keyword.toLowerCase();
      assert.ok(!owners.has(term), 'Duplicate keyword ' + term);
      owners.set(term, name);
    }
  }
  const migrations = await readFile(new URL('../registry/MIGRATIONS.md', import.meta.url), 'utf8');
  const aliases = [
    ...migrations.matchAll(/^\| `([\w-]+)` +\| +\[[^\]]+\]\(\.\.\/skills\/([\w-]+)\/[^)]+\)/gm),
  ];
  assert.ok(aliases.length > 0);
  for (const [, alias, name] of aliases) assert.equal(owners.get(alias.toLowerCase()), name, alias);
  const probes = {
    architecture: [
      'domain modeling',
      'distributed systems',
      'DDD',
      'service extraction',
      'ADRs',
      'architecture governance',
      'Kafka',
      'distributed locks',
    ],
    database: ['SQL tuning', 'query plans', 'CDC', 'pool sizing', 'EXPLAIN', 'slow SQL'],
    development: [
      'delivery',
      'software delivery',
      'code review',
      'rollback',
      'audit skills',
      'skill review',
      'skill authoring',
      'skill engineering',
      'PR',
    ],
    java: [
      'java-code-craft',
      'Java Code Craft',
      'JSpecify',
      'JVM performance',
      'JVM diagnostics',
      'testcontainers',
      'java tests',
      'OOMKilled',
      'JFR',
      'virtual threads',
      'Mockito',
      'GC tuning',
      'ABA',
    ],
    'spring-boot': [
      'framework wiring',
      'Spring Boot',
      'test slices',
      'JPA',
      'OpenAPI',
      'spring context',
    ],
  };
  const checkOwner = async (text, name) => {
    const [result] = await registry.search({ text, limit: 1 });
    assert.equal(result?.name, name, text);
  };
  for (const [term, name] of owners) await checkOwner(term, name);
  for (const [name, terms] of Object.entries(probes)) {
    for (const term of terms) await checkOwner(term, name);
  }
});
