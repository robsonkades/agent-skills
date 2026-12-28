import assert from 'node:assert/strict';
import { readFileSync, mkdirSync, writeFileSync } from 'node:fs';
import { dirname, resolve, join } from 'node:path';

// Extract only the reviewed package's example; never accept a target expression or source URL.
assert.equal(process.argv.length, 3, 'Usage: node extract-probe.mjs <new-scratch-directory>');
const packageDirectory = dirname(import.meta.dirname);
const reference = join(packageDirectory, 'references/patterns/interpreter/worked-example.md');
const blocks = [...readFileSync(reference, 'utf8').matchAll(/```java\r?\n([\s\S]*?)```/g)].map(
  (match) => match[1],
);
function block(prefix) {
  const found = blocks.filter((candidate) => candidate.startsWith(prefix));
  assert.equal(found.length, 1, `Expected one Java block beginning with: ${prefix}`);
  return found[0];
}

const ast = block('public sealed interface Filter');
const enumStart = ast.indexOf('public enum Operator');
assert.ok(enumStart > 0, 'Operator declaration missing from the AST block');
const methods = [
  'static void checkStructure',
  'static boolean matches',
  'static List<Issue> validate',
  'static Predicate<Document> compile',
]
  .map(block)
  .join('\n');
const template = readFileSync(
  join(packageDirectory, 'assets/InterpreterProbe.java.template'),
  'utf8',
);
const marker = '/* EXTRACTED_METHODS */';
assert.equal(template.split(marker).length, 2, 'Expected one fixture insertion marker');

// Validate all inputs before writing. Refuse existing destinations, including earlier results.
const destination = resolve(process.argv[2]);
mkdirSync(destination);
const target = join(destination, 'src', 'probe');
mkdirSync(target, { recursive: true });
writeFileSync(
  join(target, 'Filter.java'),
  'package probe;\nimport java.util.Objects;\n' + ast.slice(0, enumStart),
  { flag: 'wx' },
);
writeFileSync(join(target, 'Operator.java'), 'package probe;\n' + ast.slice(enumStart), {
  flag: 'wx',
});
writeFileSync(
  join(target, 'InterpreterProbe.java'),
  template.replace(marker, () => methods),
  {
    flag: 'wx',
  },
);
console.log(`Extracted 3 fixture sources into ${target}; compile and run separately.`);
