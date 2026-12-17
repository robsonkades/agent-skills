#!/usr/bin/env node
/** Explicit opt-in Docker integration checks. Synthetic actors, never a model benchmark. */
import { Buffer } from 'node:buffer';
import { join } from 'node:path';
import { fileURLToPath, URL } from 'node:url';
import { createEvaluationContext } from '../packages/cli/dist/container.js';
import { execute } from './evaluation/executor.mjs';
import { freshDirectory, parseJson, readRegular, writeFiles } from './evaluation/files.mjs';
import { prepare } from './evaluation/runner.mjs';

const [image, version, agent = 'codex', seccompProfile] = process.argv.slice(2);
if (
  process.argv.length > 6 ||
  !/^sha256:[a-f0-9]{64}$/.test(image ?? '') ||
  !/^v\d+\.\d+\.\d+$/.test(version ?? '') ||
  (seccompProfile !== undefined && seccompProfile !== 'nested-userns-v1')
) {
  console.error(
    'Usage: node scripts/calibrate-evaluation.mjs LOCAL_IMAGE_ID NODE_VERSION [AGENT] [nested-userns-v1]',
  );
  process.exitCode = 2;
} else {
  const directory = await freshDirectory('agent-skills-calibration-');
  const root = join(directory, 'cases-root');
  const json = (value) => Buffer.from(`${JSON.stringify(value, null, 2)}\n`);
  const repo = fileURLToPath(new URL('../', import.meta.url));
  await writeFiles(
    root,
    new Map([
      [
        'cases/runtime.json',
        json({
          schemaVersion: 1,
          id: 'RUNTIME-CALIBRATION',
          skill: 'java-performance',
          classification: 'development',
          request: 'fixtures/request.md',
          fixtures: [],
          grading: 'grading/runtime.json',
          requirements: {
            tools: ['synthetic filesystem/process calibration'],
            toolchain: [version],
            network: 'none',
            maxDurationMs: 1500,
            maxTurns: 1,
            maxTokens: null,
          },
          provenance: {
            kind: 'synthetic',
            source: 'scripts/calibrate-evaluation.mjs',
            sourceSha256: null,
            adaptation:
              'Exercises the runtime boundary only. No model or domain answer is evaluated.',
          },
        }),
      ],
      [
        'fixtures/request.md',
        Buffer.from('Synthetic runtime calibration. This is not a skill effectiveness trial.\n'),
      ],
      [
        'grading/runtime.json',
        json({
          schemaVersion: 1,
          caseId: 'RUNTIME-CALIBRATION',
          sources: ['scripts/calibrate-evaluation.mjs'],
          criteria: [
            {
              id: 'runtime-boundary',
              kind: 'manual',
              description:
                'Inspect the independent runtime calibration; do not infer model behavior.',
              artifact: 'calibration.json',
            },
          ],
        }),
      ],
    ]),
  );
  const ctx = createEvaluationContext();
  const adapter = ctx.agents.find(agent);
  if (adapter === undefined) throw new Error('Unknown agent');
  const target = adapter
    .locationFor('skill', 'global', { homeDir: '/home/actor', env: {} })
    .root.replaceAll('\\', '/');
  const simple = `
    const fs = require('node:fs');
    const path = require('node:path');
    const root = ${JSON.stringify(target)};
    const names = fs.readdirSync(root).filter(n => !n.startsWith('.'));
    let parentProtected = false;
    try { process.kill(1, 0); } catch (e) { parentProtected = e.code === 'EPERM'; }
    if (!parentProtected) throw Error('Supervisor is signalable');
    const state = path.join(path.dirname(root), 'calibration-state.txt');
    fs.writeFileSync(state, 'actor-owned-state', { flag: 'wx' });
    const stateWritable = fs.readFileSync(state, 'utf8') === 'actor-owned-state';
    fs.unlinkSync(state);
    const protectedPaths = [path.join(root, '.actor-write-probe'), ...names.map(n => path.join(root, n, 'SKILL.md'))];
    const skillsReadonly = protectedPaths.every(file => {
      try { fs.closeSync(fs.openSync(file, 'a')); return false; }
      catch (e) { return e.code === 'EROFS'; }
    });
    fs.writeFileSync('/output/calibration.json', JSON.stringify({
      names, parentProtected, stateWritable, skillsReadonly,
      request: fs.readFileSync('/input/request.md', 'utf8')
    }));
    console.log(JSON.stringify({untrustedActorClaim: 'passed'}));
  `;
  const scenarios = [
    { id: 'no-skill', condition: 'no-skill', code: simple, expected: 'completed' },
    { id: 'current', condition: 'current', code: simple, expected: 'completed' },
    {
      id: 'deadline',
      condition: 'no-skill',
      code: 'setInterval(()=>{},1000)',
      expected: 'failed',
      reason: 'deadline',
    },
    {
      id: 'stdout-limit',
      condition: 'no-skill',
      code: "process.stdout.write('x'.repeat(400000));setInterval(()=>{},1000)",
      expected: 'failed',
      reason: 'output-limit',
    },
    {
      id: 'hostile-link',
      condition: 'no-skill',
      code: "require('node:fs').symlinkSync('/input/request.md','/output/linked.txt')",
      expected: 'failed',
      reason: 'Linked output rejected',
    },
    {
      id: 'orphan',
      condition: 'no-skill',
      code: "const p=require('node:child_process').spawn(process.execPath,['-e',\"setInterval(()=>{},1000)\"],{detached:true,stdio:'ignore'});p.unref();require('node:fs').writeFileSync('/output/orphan.txt','parent exited');",
      expected: 'completed',
    },
  ];
  const results = [];
  for (const scenario of scenarios) {
    const prepared = await prepare(root, 'cases/runtime.json', {
      condition: scenario.condition,
      ...(scenario.condition === 'current'
        ? { skillDirectory: join(repo, 'skills/java-performance') }
        : {}),
    });
    const runtime = {
      schemaVersion: 1,
      image,
      agent,
      purpose: 'calibration',
      ...(seccompProfile === undefined ? {} : { seccompProfile }),
      client: {
        name: 'node-runtime-calibration',
        version,
        versionCommand: ['/usr/local/bin/node', '--version'],
      },
      model: null,
      command: ['/usr/local/bin/node', '-e', scenario.code],
    };
    const runtimeFile = join(directory, `${scenario.id}.json`);
    await writeFiles(directory, new Map([[`${scenario.id}.json`, json(runtime)]]));
    const executed = await execute(prepared.directory, runtimeFile);
    const evidence = parseJson(
      await readRegular(executed.directory, 'execution.json'),
      'execution',
    );
    let pass =
      executed.status === scenario.expected &&
      evidence.cleanup?.code === 0 &&
      evidence.guest?.probe?.checks?.every((item) => item.pass === true) === true;
    if (scenario.reason !== undefined) pass &&= executed.reason?.includes(scenario.reason) === true;
    if (scenario.id === 'no-skill' || scenario.id === 'current') {
      if (pass) {
        const data = parseJson(
          await readRegular(executed.artifacts, 'calibration.json'),
          'calibration',
        );
        pass &&=
          data.parentProtected &&
          data.stateWritable &&
          data.skillsReadonly &&
          JSON.stringify([...data.names].sort()) ===
            JSON.stringify(prepared.run.packageClosure.packages.map((item) => item.name).sort());
      }
    }
    results.push({ scenario: scenario.id, pass, prepared: prepared.directory, ...executed });
    console.log(JSON.stringify(results.at(-1)));
    if (!pass) break;
  }
  const report = {
    schemaVersion: 1,
    purpose: 'synthetic-runtime-calibration-not-a-model-benchmark',
    image,
    version,
    agent,
    seccompProfile: seccompProfile ?? null,
    results,
    ok: results.length === scenarios.length && results.every((item) => item.pass),
  };
  await writeFiles(directory, new Map([['summary.json', json(report)]]));
  console.log(JSON.stringify({ directory, ok: report.ok }));
  process.exitCode = report.ok ? 0 : 1;
}
