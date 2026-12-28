// Maintainer check. Requires a JDK 25 toolchain, independent of the Node-only CI matrix.
// Compile the shipped examples verbatim so application-like tests exercise the actual advice.
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath, URL } from 'node:url';

const skill = fileURLToPath(new URL('../skills/java/', import.meta.url));
const fixtures = fileURLToPath(
  new URL('./evaluation/corpus/fixtures/java-language/', import.meta.url),
);
const out = mkdtempSync(join(tmpdir(), 'java-language-'));

function snippet(relative) {
  const markdown = readFileSync(join(skill, 'references', 'language', relative), 'utf8');
  const blocks = [...markdown.matchAll(/^```java\r?\n([\s\S]*?)^```/gm)];
  assert.equal(blocks.length, 1, relative);
  return blocks[0][1];
}

function compile(release, ...files) {
  execFileSync(
    'javac',
    [
      '--release',
      String(release),
      '-proc:none',
      '-encoding',
      'UTF-8',
      '-Xlint:all',
      '-Werror',
      '-cp',
      out,
      '-d',
      out,
      ...files,
    ],
    { cwd: out, stdio: 'inherit' },
  );
}

function run(name, ...args) {
  execFileSync('java', ['-ea', '-cp', out, name, ...args], {
    cwd: out,
    stdio: 'inherit',
    timeout: 30000,
  });
}

function check(release, examples, body) {
  const name = 'Contracts' + release;
  const source = `
    import java.io.*;
    import java.nio.charset.StandardCharsets;
    import java.nio.file.*;
    import java.util.*;
    import java.util.concurrent.*;
    class ${name} {
      ${examples.map(snippet).join('\n')}
      public static void main(String[] args) throws IOException {
        ${body}
        System.out.println("PASS examples targeting release ${release}");
      }
    }
  `;
  writeFileSync(join(out, name + '.java'), source);
  compile(release, name + '.java');
  run(name);
}

try {
  execFileSync('javac', ['-version'], { stdio: 'inherit' });
  execFileSync('java', ['-version'], { stdio: 'inherit' });
  check(
    17,
    ['null-safety/guide.md', 'immutability/guide.md', 'resource-management/guide.md'],
    `
    var linked = new LinkedList<String>(List.of("a", "b")) {
      @Override public String get(int i) { throw new AssertionError("indexed traversal"); }
    };
    validateLines(List.of());
    validateLines(new ArrayList<>(linked));
    validateLines(linked);
    linked.add(null);
    try {
      validateLines(linked);
      throw new AssertionError("missing rejection");
    } catch (IllegalArgumentException failure) {
      assert failure.getMessage().equals("lines[2] is required");
    }
    byte[] input = {1, 2};
    var key = new BinaryKey(input);
    var index = Map.of(key, "found");
    input[0]++;
    key.bytes()[1]++;
    assert "found".equals(index.get(new BinaryKey(new byte[]{1, 2})));
    assert key.equals(new BinaryKey(key.bytes()));
    var file = Files.createFile(Path.of("input"));
    assert firstLine(file).isEmpty();
    Files.writeString(file, "São Paulo\\nsecond");
    assert firstLine(file).orElseThrow().equals("São Paulo");
    Files.delete(file);
  `,
  );
  check(
    21,
    ['modern-java.md', 'resource-management/async-and-pooled-resources.md'],
    `
    assert describe(new Accepted(42)).equals("42");
    assert describe(new Refused("closed")).equals("closed");
    var file = Files.createFile(Path.of("async"));
    assert read(file, Runnable::run).join().isEmpty();
    Files.writeString(file, "\\n");
    assert read(file, Runnable::run).join().orElseThrow().isEmpty();
    Files.delete(file);
    try {
      read(file, Runnable::run).join();
      throw new AssertionError("missing file confused with EOF");
    } catch (CompletionException failure) {
      assert failure.getCause() instanceof NoSuchFileException;
    }
    try {
      read(file, task -> {throw new RejectedExecutionException("full");});
      throw new AssertionError("expected synchronous rejection");
    } catch (RejectedExecutionException failure) {
      assert failure.getMessage().equals("full");
    }
  `,
  );
  check(
    25,
    ['concurrency.md'],
    `
    assert !REQUEST_ID.isBound();
    inRequest("outer", () -> {
      try {
        inRequest("inner", () -> {
          assert REQUEST_ID.get().equals("inner");
          throw new IllegalStateException("abort");
        });
        throw new AssertionError("failure swallowed");
      } catch (IllegalStateException failure) {
        assert failure.getMessage().equals("abort");
        assert REQUEST_ID.get().equals("outer");
      }
    });
    assert !REQUEST_ID.isBound();
  `,
  );
  compile(16, join(skill, 'scripts/ObjectContractCheck.java'));
  run('ObjectContractCheck');
  compile(
    17,
    join(skill, 'assets/FilterCompositionProbe.java'),
    join(fixtures, 'TemporalChecks.java'),
  );
  run('TemporalChecks');
  for (const mode of ['default-replacement', 'preserving-factory', 'context-roles']) {
    run('FilterCompositionProbe', mode);
  }
} finally {
  rmSync(out, { recursive: true, force: true });
}
