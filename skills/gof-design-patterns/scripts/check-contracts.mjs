import assert from 'node:assert/strict';
import { execFile } from 'node:child_process';
import { createHash } from 'node:crypto';
import { mkdir, mkdtemp, readFile, writeFile } from 'node:fs/promises';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { promisify } from 'node:util';

const execute = promisify(execFile);
const scriptPath = fileURLToPath(import.meta.url);
const packageDirectory = resolve(dirname(scriptPath), '..');
const sha256 = (value) => createHash('sha256').update(value).digest('hex');
const snippets = [
  ['audit-page-model', '@@AUDIT_PAGE_MODEL@@'],
  ['audit-spliterator', '@@AUDIT_SPLITERATOR@@'],
];

export function extractSnippet(document, id) {
  assert.match(id, /^[a-z0-9-]+$/, 'Invalid snippet identifier');
  const start = '<!-- example:' + id + ':start -->';
  const end = '<!-- example:' + id + ':end -->';
  assert.equal(document.split(start).length, 2, 'Expected one start marker for ' + id);
  assert.equal(document.split(end).length, 2, 'Expected one end marker for ' + id);
  const from = document.indexOf(start) + start.length;
  const to = document.indexOf(end);
  assert.ok(to > from, 'Reversed snippet markers for ' + id);
  const segment = document.slice(from, to).trim();
  const fence = '\x60\x60\x60';
  assert.equal(segment.split(fence).length, 3, 'Expected one fenced block for ' + id);
  const pattern = new RegExp('^' + fence + 'java\\r?\\n([\\s\\S]*?)\\r?\\n' + fence + '$');
  const match = pattern.exec(segment);
  assert.ok(match, 'Expected a Java block for ' + id);
  return match[1];
}

export function renderFixture(document, template) {
  let source = template;
  for (const [id, placeholder] of snippets) {
    assert.equal(template.split(placeholder).length, 2, 'Expected one placeholder for ' + id);
    source = source.replace(placeholder, () => extractSnippet(document, id));
  }
  assert.ok(!/@@AUDIT_[A-Z_]+@@/.test(source), 'Unresolved fixture placeholder');
  return source;
}

async function main(outputDirectory) {
  const [document, template, manifest, script] = await Promise.all([
    readFile(join(packageDirectory, 'references/iterator/worked-example.md'), 'utf8'),
    readFile(join(packageDirectory, 'scripts/IteratorContractCheck.java.template'), 'utf8'),
    readFile(join(packageDirectory, 'skill.yaml'), 'utf8'),
    readFile(scriptPath, 'utf8'),
  ]);
  const source = renderFixture(document, template); // Validate before writing or spawning.
  const version = /^version:\s*(\S+)/m.exec(manifest)?.[1];
  assert.ok(version, 'Package version missing');
  const output = resolve(outputDirectory);
  await mkdir(output, { recursive: true });
  const runDirectory = await mkdtemp(join(output, 'iterator-contract-'));
  const reportPath = join(runDirectory, 'report.json');
  const report = {
    status: 'running',
    skill: 'gof-design-patterns',
    topic: 'iterator',
    version,
    compileRelease: 17,
    node: process.version,
    sources: {
      'references/iterator/worked-example.md': sha256(document),
      'scripts/IteratorContractCheck.java.template': sha256(template),
      'scripts/check-contracts.mjs': sha256(script),
      'skill.yaml': sha256(manifest),
      'generated/IteratorContractCheck.java': sha256(source),
    },
    snippets: Object.fromEntries(
      snippets.map(([id]) => [id, sha256(extractSnippet(document, id))]),
    ),
    commands: [],
    limitations: [
      'Fake transport and controllable deadline state; no provider, HTTP, JDBC or server-cursor integration.',
      'Compile target 17 is not a Java 17 runtime result; inspect the recorded java version.',
      'Unsplittable sequential/parallel agreement does not validate parallel decomposition.',
      'Invalid-characteristic observations have no portable expected result.',
      'Technical checks only; no independent agent evaluation or performance measurement.',
    ],
  };
  async function invoke(command, args) {
    const entry = { command, args, cwd: runDirectory };
    report.commands.push(entry);
    try {
      const result = await execute(command, args, {
        cwd: runDirectory,
        encoding: 'utf8',
        timeout: 10000,
        maxBuffer: 1024 * 1024,
        windowsHide: true,
      });
      Object.assign(entry, result, { exitCode: 0 });
      return result;
    } catch (error) {
      Object.assign(entry, {
        exitCode: error.code,
        stdout: error.stdout,
        stderr: error.stderr,
        killed: error.killed,
        error: error.message,
      });
      throw error;
    }
  }
  try {
    await writeFile(join(runDirectory, 'IteratorContractCheck.java'), source, { flag: 'wx' });
    await invoke('javac', ['-version']);
    await invoke('java', ['-version']);
    await invoke('javac', ['--release', '17', '-d', 'classes', 'IteratorContractCheck.java']);
    const execution = await invoke('java', ['-cp', 'classes', 'IteratorContractCheck']);
    const count = /^PASS (\d+) technical contract cases;/m.exec(execution.stdout);
    assert.ok(count && Number(count[1]) > 0, 'No executed contract cases were reported');
    report.contractCases = Number(count[1]);
    report.implementationObservations = execution.stdout
      .split(/\r?\n/)
      .filter((line) => line.startsWith('OBSERVATION '));
    report.status = 'passed';
  } catch (error) {
    report.status = 'failed';
    report.error = error.message;
    throw error;
  } finally {
    await writeFile(reportPath, JSON.stringify(report, null, 2) + '\n', { flag: 'wx' });
    console.log(
      JSON.stringify({
        status: report.status,
        contractCases: report.contractCases,
        implementationObservations: report.implementationObservations,
        reportPath,
      }),
    );
  }
}

if (process.argv[1] && resolve(process.argv[1]) === scriptPath) {
  if (process.argv.length !== 3 || process.argv[2] === '--help') {
    console.log('Usage: node scripts/check-contracts.mjs <scratch-directory>');
    if (process.argv[2] !== '--help') process.exitCode = 2;
  } else {
    await main(process.argv[2]).catch((error) => {
      console.error(error.message);
      process.exitCode = 1;
    });
  }
}
