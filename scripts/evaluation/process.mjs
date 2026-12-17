/** Bounded Docker CLI transport. A timed-out CLI is not proof its container stopped. */
import { spawn } from 'node:child_process';
import { Buffer } from 'node:buffer';
import { performance } from 'node:perf_hooks';
import { setTimeout, clearTimeout } from 'node:timers';

export function capture(
  command,
  args,
  { timeoutMs = 15000, maxBytes = 1024 * 1024, env = process.env, cwd } = {},
) {
  return new Promise((resolve) => {
    const started = performance.now();
    const child = spawn(command, args, {
      shell: false,
      windowsHide: true,
      env,
      cwd,
      stdio: ['ignore', 'pipe', 'pipe'],
    });
    const chunks = { stdout: [], stderr: [] };
    let size = 0;
    let error = null;
    let settled = false;
    const finish = (code, signal) => {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      clearTimeout(reapTimer);
      resolve({
        code,
        signal,
        error,
        durationMs: Math.ceil(performance.now() - started),
        stdout: Buffer.concat(chunks.stdout).toString('utf8'),
        stderr: Buffer.concat(chunks.stderr).toString('utf8'),
      });
    };
    let reapTimer;
    const stop = (reason) => {
      if (error !== null) return;
      error = reason;
      child.kill('SIGKILL');
      // Descendants can retain pipes. Bound the transport independently of EOF.
      reapTimer = setTimeout(() => {
        child.stdout.destroy();
        child.stderr.destroy();
        finish(null, 'SIGKILL');
      }, 1000);
    };
    const timer = setTimeout(() => stop('deadline'), timeoutMs);
    for (const stream of ['stdout', 'stderr'])
      child[stream].on('data', (bytes) => {
        const allowed = Math.max(0, maxBytes - size);
        chunks[stream].push(bytes.subarray(0, allowed));
        size += bytes.length;
        if (size > maxBytes) stop('output-limit');
      });
    child.on('error', (cause) => {
      error = cause.message;
      finish(null, null);
    });
    child.on('close', finish);
  });
}
