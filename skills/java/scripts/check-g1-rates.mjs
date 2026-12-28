import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import test from 'node:test';

// Runs the shipped helper on synthetic stdin only; no captures, network or file writes.
const helper = fileURLToPath(new URL('./g1-rates.awk', import.meta.url));
const fixture = readFileSync(
  resolve(dirname(import.meta.dirname), 'assets', 'g1-rate-window.txt'),
  'utf8',
);
const lines = fixture.trimEnd().split('\n');
const withoutHeader = lines.slice(1).join('\n') + '\n';
const youngStart = '[10.000s][info][gc,start  ] GC(1) Pause Young (Normal) (G1 Evacuation Pause)\n';
const acrossFullGc = (duration) =>
  lines.slice(0, 7).join('\n') +
  `\n[10.100s][info][gc] GC(2) Pause Full (G1 Compaction Pause) 101M->90M(256M) ${duration}\n` +
  lines.slice(7).join('\n').replaceAll('GC(2)', 'GC(3)') +
  '\n';
const expected = [
  /young GCs=3\s+span=0\.200s\s+region=1MiB/,
  /Eden refill ~ 150\.0 MiB\/s\s+old growth ~ 25\.0 MiB\/s/,
  /old growth\/Eden refill = 16\.7%/,
];

const successes = [
  {
    name: 'tied timestamps preserve distinct events and exclude first-event numerators',
    input: fixture,
  },
  {
    name: 'strictly increasing timestamps keep the same completion-window arithmetic',
    input: fixture.replace(/\[10\.000s\](.*GC\(1\))/g, '[10.100s]$1'),
  },
  { name: 'CRLF input', input: fixture.replace(/\r?\n/g, '\r\n') },
  { name: 'padded tags', input: fixture.replace(/\[gc(,heap)?\]/g, '[gc$1       ]') },
  {
    name: 'tagged pause starts are separate from completions',
    input: fixture.replace(lines[4], youngStart + lines[4]),
  },
  {
    name: 'optional NUMA Eden suffix does not change aggregate counts',
    input: fixture.replace('Eden regions: 10->0(20)', 'Eden regions: 10->0(20) (0: 4->0, 1: 6->0)'),
  },
  {
    name: 'known region size supplied for a rotated-out init block',
    input: withoutHeader,
    region: '1',
  },
  {
    name: 'negative old delta is not subtracted from the positive-growth proxy',
    input: fixture.replace('Old regions: 99->101', 'Old regions: 99->98'),
    expected: [/Eden refill ~ 150\.0 MiB\/s\s+old growth ~ 15\.0 MiB\/s/],
  },
];

const failures = [
  {
    name: 'young start timestamp exceeds first region timestamp',
    input: fixture.replace(lines[4], youngStart.replace('10.000s', '18.000s') + lines[4]),
    reason: /-:6: GC\(1\): decreasing uptime/,
  },
  {
    name: 'Eden timestamp exceeds Old timestamp',
    input: fixture.replace(lines[4], lines[4].replace('10.000s', '18.000s')),
    reason: /-:6: GC\(1\): decreasing uptime/,
  },
  {
    name: 'Old timestamp exceeds completion timestamp',
    input: fixture.replace(lines[5], lines[5].replace('10.000s', '18.000s')),
    reason: /-:7: GC\(1\): decreasing uptime/,
  },
  {
    name: 'heap records need seconds uptime even when completions have it',
    input: fixture.replace(lines[4], lines[4].slice('[10.000s]'.length)),
    reason: /-:5: GC\(1\): missing seconds-uptime/,
  },
  { name: 'empty input is unknown, not zero allocation', input: '', reason: /need >= 2 young GCs/ },
  {
    name: 'decreasing completion time differs from a tie',
    input: fixture.replace('[10.000s][info][gc] GC(1)', '[9.999s][info][gc] GC(1)'),
    reason: /-:7: GC\(1\): decreasing uptime/,
  },
  {
    name: 'zero overall span',
    input: fixture.replaceAll('10.200s', '10.000s'),
    reason: /non-positive observation span/,
  },
  {
    name: 'only one completed event',
    input: lines.slice(0, 4).join('\n'),
    reason: /need >= 2 young GCs/,
  },
  {
    name: 'missing Old record',
    input: fixture.replace(lines[5] + '\n', ''),
    reason: /GC\(1\): incomplete Eden\/Old/,
  },
  {
    name: 'duplicate Eden record',
    input: fixture.replace(lines[4], lines[4] + '\n' + lines[4]),
    reason: /duplicate or late Eden/,
  },
  {
    name: 'duplicate completion',
    input: fixture.replace(lines[6], lines[6] + '\n' + lines[6]),
    reason: /duplicate young-pause completion/,
  },
  {
    name: 'malformed Eden count',
    input: fixture.replace('Eden regions: 10->0(20)', 'Eden regions: ten->0(20)'),
    reason: /malformed Eden regions/,
  },
  {
    name: 'malformed Old count',
    input: fixture.replace('Old regions: 99->101', 'Old regions: 99->101(20)'),
    reason: /malformed Old regions/,
  },
  {
    name: 'orphan records at the end',
    input: lines.slice(0, -1).join('\n'),
    reason: /-:8: GC\(2\): Eden regions without a completed young pause/,
  },
  {
    name: 'orphan Old record retains its input line at end of stream',
    input: [...lines.slice(0, 7), lines[8], ''].join('\n'),
    reason: /-:8: GC\(2\): Old regions without a completed young pause/,
  },
  { name: 'missing region-size evidence', input: withoutHeader, reason: /missing region size/ },
  {
    name: 'unsupported region units',
    input: fixture.replace('Size: 1M', 'Size: 1024K'),
    reason: /unsupported Heap Region Size/,
  },
  {
    name: 'conflicting region size',
    input: fixture,
    region: '2',
    reason: /conflicting Heap Region Size/,
  },
  {
    name: 'late init block can indicate another JVM lifetime',
    input: fixture + lines[0] + '\n',
    reason: /late, non-positive or conflicting/,
  },
  {
    name: 'zero region-size argument',
    input: fixture,
    region: '0',
    reason: /arguments: region_mb must be a positive integer/,
  },
  {
    name: 'fractional region-size argument',
    input: fixture,
    region: '1.5',
    reason: /region_mb must be a positive integer/,
  },
  {
    name: 'missing uptime decorator',
    input: fixture.replaceAll(/\[10\.[0-9]+s\]/g, ''),
    reason: /missing seconds-uptime/,
  },
  {
    name: 'unsupported duration unit',
    input: fixture.replace('0.100ms', '100us'),
    reason: /unsupported young-pause completion duration/,
  },
  {
    name: 'Full GC boundary cannot be included in a young-only rate',
    input: acrossFullGc('2.000ms'),
    reason: /Full GC in window/,
  },
  {
    name: 'unsupported Full GC duration must not bypass the boundary guard',
    input: acrossFullGc('2000us'),
    reason: /Full GC in window/,
  },
  {
    name: 'an untagged Full GC still breaks the window',
    input: acrossFullGc('2.000ms').replace('[info][gc] GC(2) Pause Full', ' GC(2) Pause Full'),
    reason: /Full GC in window/,
  },
  {
    name: 'an untagged middle collection cannot disappear from the numerator',
    input: fixture.replace(/\[info\]\[gc(?:,heap)?\] GC\(1\)/g, ' GC(1)'),
    reason: /missing or unsupported.*tags/,
  },
  {
    name: 'uptime-only logging cannot produce rates',
    input: fixture.replace(/\[info\]\[gc(?:,heap|,init)?\]/g, ''),
    reason: /missing or unsupported.*tags/,
  },
  {
    name: 'unknown tag shape on an otherwise complete pause cannot be silently dropped',
    input: fixture.replace(/\[gc(?:,heap)?\] GC\(1\)/g, '[custom] GC(1)'),
    reason: /missing or unsupported.*tags/,
  },
  {
    name: 'a start without its region rows and completion invalidates the window',
    input: fixture.replace(lines.slice(4, 7).join('\n') + '\n', youngStart),
    reason: /-:5: GC\(1\): start without a completed young pause/,
  },
  {
    name: 'a second start cannot hide a repeated partial pause',
    input: fixture.replace(lines[4], youngStart.repeat(2) + lines[4]),
    reason: /duplicate or late young-pause start/,
  },
  {
    name: 'a pause start after its completion is out of order',
    input: fixture.replace(lines[7], youngStart + lines[7]),
    reason: /duplicate or late young-pause start/,
  },
  {
    name: 'a truncated young completion without tags invalidates the observation',
    input: fixture + '[10.300s] GC(4) Pause Young (Mixed) (G1 Evacuation Pause)\n',
    reason: /missing or unsupported.*tags/,
  },
];

function run(sample, awk, awkArguments) {
  const variables = sample.region === undefined ? [] : ['-v', `region_mb=${sample.region}`];
  const result = spawnSync(awk, [...awkArguments, ...variables, '-f', helper], {
    input: sample.input,
    encoding: 'utf8',
    env: { ...process.env, LC_ALL: 'C' },
    timeout: 5000,
    maxBuffer: 1024 * 1024,
    windowsHide: true,
  });
  assert.equal(
    result.error,
    undefined,
    result.error && `Cannot execute awk ${awk}: ${result.error.message}`,
  );
  assert.equal(result.signal, null);
  assert.equal(result.stderr, '');
  return result;
}

export function registerG1RateChecks(awk = 'awk', awkArguments = []) {
  for (const sample of successes) {
    test(sample.name, () => {
      const result = run(sample, awk, awkArguments);
      assert.equal(result.status, 0, result.stdout);
      for (const pattern of sample.expected ?? expected) assert.match(result.stdout, pattern);
      assert.doesNotMatch(result.stdout, /cannot compute/);
    });
  }

  for (const sample of failures) {
    test(sample.name, () => {
      const result = run(sample, awk, awkArguments);
      assert.equal(result.status, 1, result.stdout);
      assert.match(result.stdout, sample.reason);
      assert.doesNotMatch(result.stdout, /Eden refill ~|old growth ~/);
    });
  }
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const [awk = 'awk', ...awkArguments] = process.argv.slice(2);
  registerG1RateChecks(awk, awkArguments);
}
