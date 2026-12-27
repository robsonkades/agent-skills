// Opt-in check for the standalone Java 21 models. The package manager needs only Node.
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath, URL } from 'node:url';

const assets = fileURLToPath(new URL('../skills/distributed-systems/assets/', import.meta.url));
const examples = [
  'DeliveryRecoveryChecks',
  'FencingProtocolChecks',
  'RetryBudgetChecks',
  'SnapshotResolverExample',
];

for (const tool of ['javac', 'java']) {
  execFileSync(tool, ['-version'], { timeout: 30000, stdio: 'inherit' });
}

for (const name of examples) {
  // Compile each in isolation, as a reader following just one protocol would.
  const scratch = mkdtempSync(join(tmpdir(), 'distributed-systems-'));
  const options = { cwd: scratch, timeout: 30000, encoding: 'utf8' };
  try {
    execFileSync(
      'javac',
      [
        '--release',
        '21',
        '-encoding',
        'UTF-8',
        '-Xlint:all',
        '-Werror',
        '-proc:none',
        '-cp',
        scratch,
        '-d',
        scratch,
        join(assets, name + '.java'),
      ],
      options,
    );
    const output = execFileSync('java', ['-cp', scratch, name], options);
    assert.match(output, /^PASS: [1-9]\d* .+ checks$/m, name);
    process.stdout.write(output);
  } finally {
    rmSync(scratch, { recursive: true, force: true });
  }
}
