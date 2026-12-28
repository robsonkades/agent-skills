// Opt-in maintainer check with JDK 25. Only the isolated preview probe enables preview.
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath, URL } from 'node:url';

const skill = fileURLToPath(new URL('../skills/java/references/concurrency/', import.meta.url));
const fixtures = fileURLToPath(
  new URL('./evaluation/corpus/fixtures/java-concurrency/', import.meta.url),
);
const out = mkdtempSync(join(tmpdir(), 'java-concurrency-'));

function invoke(tool, args) {
  execFileSync(tool, args, { cwd: out, timeout: 30000, stdio: 'inherit' });
}

function compile(release, examples, preview = false) {
  invoke('javac', [
    '--release',
    String(release),
    ...(preview ? ['--enable-preview', '-Xlint:all,-preview'] : ['-Xlint:all']),
    '-Werror',
    '-encoding',
    'UTF-8',
    '-proc:none',
    '-cp',
    out,
    '-d',
    out,
    ...examples,
  ]);
}

try {
  invoke('javac', ['-version']);
  invoke('java', ['-version']);
  const files = new Set();
  for (const path of readdirSync(skill, { recursive: true })) {
    if (!path.endsWith('.md')) continue;
    const source = readFileSync(join(skill, path), 'utf8');
    for (const [, block] of source.matchAll(/^```java\r?\n([\s\S]*?)^```/gm)) {
      const name = /^final class (\w+)/m.exec(block)?.[1];
      assert.ok(name && !files.has(name), 'Missing or duplicate example class in ' + path);
      files.add(name);
      writeFileSync(join(out, name + '.java'), block);
    }
  }

  const baseline = [
    'AdmissionProbe',
    'CallerView',
    'CpuWorkers',
    'DependencyGate',
    'OneShot',
    'PublishedRange',
    'Slot',
    'Split',
  ];
  assert.deepEqual(
    files,
    new Set([...baseline, 'VirtualBatch', 'RequestIdentity', 'RequiredPair']),
  );
  compile(
    17,
    baseline.map((name) => name + '.java'),
  );
  compile(21, ['VirtualBatch.java']);
  compile(25, ['RequestIdentity.java', join(fixtures, 'ConcurrencyChecks.java')]);
  invoke('java', ['-ea', '-cp', out, 'AdmissionProbe']);
  console.log('PASS saturated admission, refusal and recovery');
  invoke('java', ['-ea', '-cp', out, 'ConcurrencyChecks']);

  compile(25, ['RequiredPair.java', join(fixtures, 'ScopeChecks.java')], true);
  invoke('java', ['--enable-preview', '-ea', '-cp', out, 'ScopeChecks']);
  console.log('PASS ' + files.size + ' Java examples extracted from the Java concurrency guides');
} finally {
  rmSync(out, { recursive: true, force: true });
}
