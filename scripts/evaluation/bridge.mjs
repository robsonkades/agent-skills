/** Trusted duplex transport. Production calls originate only in the container PID 1 supervisor. */
import { Buffer } from 'node:buffer';
import { spawn } from 'node:child_process';
import { performance } from 'node:perf_hooks';
import { clearTimeout, setTimeout } from 'node:timers';
import { TextDecoder } from 'node:util';

const byteLimit = 256 * 1024;
const lineLimit = 128 * 1024;
const recordLimit = 4096;

export function runNativeBridge({ session, command, processOptions, maxDurationMs }) {
  if (processOptions?.env === undefined || processOptions.cwd === undefined)
    throw new Error(
      'Native bridge requires an explicit isolated environment and working directory',
    );
  if (!Number.isSafeInteger(maxDurationMs) || maxDurationMs <= 0)
    throw new Error('Native bridge requires a positive deadline');
  return new Promise((resolve) => {
    const started = performance.now();
    const child = spawn(command[0], command.slice(1), {
      ...processOptions,
      shell: false,
      windowsHide: true,
      detached: true,
      stdio: ['pipe', 'pipe', 'pipe'],
    });
    const journal = [];
    const raw = [];
    const stderr = [];
    let bytes = 0;
    let pending = Buffer.alloc(0);
    let reason = null;
    let settled = false;
    let shuttingDown = false;
    let reapTimer;
    let shutdownTimer;
    const terminateGroup = () => {
      if (process.platform !== 'win32' && child.pid > 1) {
        try {
          process.kill(-child.pid, 'SIGKILL');
        } catch (error) {
          if (error.code !== 'ESRCH') reason ??= `kill-error:${error.message}`;
        }
      }
      child.kill('SIGKILL');
    };
    const finish = (code, signal) => {
      if (settled) return;
      settled = true;
      clearTimeout(deadline);
      clearTimeout(reapTimer);
      clearTimeout(shutdownTimer);
      if (!session.snapshot().complete) reason ??= 'native-incomplete';
      resolve({
        code,
        signal,
        reason,
        durationMs: Math.ceil(performance.now() - started),
        stdout: journal.join(''),
        serverStdoutBase64: Buffer.concat(raw).toString('base64'),
        stderr: Buffer.concat(stderr).toString('utf8'),
        bridge: { kind: 'native-stdio', ...session.snapshot() },
      });
    };
    const stop = (why) => {
      if (reason !== null || settled) return;
      reason = why;
      terminateGroup();
      reapTimer = setTimeout(() => {
        child.stdout.destroy();
        child.stderr.destroy();
        child.stdin.destroy();
        finish(null, 'SIGKILL');
      }, 1000);
    };
    const retain = (destination, data) => {
      if (settled || reason !== null) return false;
      const remaining = Math.max(0, byteLimit - bytes);
      destination.push(data.subarray(0, remaining));
      bytes += Math.min(remaining, data.length);
      if (data.length > remaining) {
        stop('output-limit');
        return false;
      }
      return true;
    };
    const record = (direction, message) => {
      if (journal.length >= recordLimit) {
        stop('record-limit');
        return false;
      }
      const line = `${JSON.stringify({ direction, message })}\n`;
      const size = Buffer.byteLength(line);
      if (bytes + size > byteLimit) {
        stop('output-limit');
        return false;
      }
      bytes += size;
      journal.push(line);
      return true;
    };
    const act = (action) => {
      for (const message of action.send) {
        if (!record('client-to-server', message)) return;
        child.stdin.write(`${JSON.stringify(message)}\n`);
      }
      if (action.stop !== null) {
        stop(action.stop);
        return;
      }
      if (action.complete && !shuttingDown) {
        shuttingDown = true;
        // EOF closes the one-turn stdio session. Preserve trailing usage/diagnostics until exit.
        child.stdin.end();
        shutdownTimer = setTimeout(() => stop('native-shutdown-timeout'), 1000);
      }
    };
    const line = (data) => {
      if (settled || reason !== null) return;
      try {
        if (data.length > lineLimit) throw new Error('Native protocol line exceeds its limit');
        const text = new TextDecoder('utf-8', { fatal: true }).decode(data);
        const message = JSON.parse(text);
        if (message === null || typeof message !== 'object' || Array.isArray(message))
          throw new Error('Native protocol message must be an object');
        if (record('server-to-client', message)) act(session.receive(message));
      } catch (error) {
        stop(`native-protocol:${error.message}`);
      }
    };
    const deadline = setTimeout(() => stop('deadline'), maxDurationMs);
    child.stdin.on('error', (error) => stop(`native-stdin:${error.message}`));
    child.stdout.on('data', (data) => {
      if (!retain(raw, data)) return;
      pending = Buffer.concat([pending, data]);
      let at;
      while ((at = pending.indexOf(10)) !== -1 && reason === null) {
        const current = pending.subarray(0, at);
        pending = pending.subarray(at + 1);
        line(current);
      }
      if (pending.length > lineLimit) stop('line-limit');
    });
    child.stdout.on('end', () => {
      if (pending.length > 0) line(pending);
      pending = Buffer.alloc(0);
    });
    child.stderr.on('data', (data) => retain(stderr, data));
    child.on('error', (error) => {
      reason ??= `native-spawn:${error.message}`;
      finish(null, null);
    });
    child.on('exit', terminateGroup);
    child.on('close', finish);
    try {
      act(session.start());
    } catch (error) {
      stop(`native-protocol:${error.message}`);
    }
  });
}
