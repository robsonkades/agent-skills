/** Synthetic stdio peer for transport tests. Never invokes Codex, a model or a tool. */
import { Buffer } from 'node:buffer';
import { appendFileSync, readFileSync } from 'node:fs';
import { createInterface } from 'node:readline';
import process from 'node:process';
import { setInterval } from 'node:timers';
import { setImmediate } from 'node:timers/promises';
import { URL } from 'node:url';

const mode = process.argv[2] ?? 'healthy';
const fixture = readFileSync(new URL('./app-server-0.172.0.jsonl', import.meta.url), 'utf8')
  .trim()
  .split('\n')
  .map((line) => JSON.parse(line).message);
const input = createInterface({ input: process.stdin });
let output = Promise.resolve();
const send = (message) => {
  output = output.then(async () => {
    const data = Buffer.from(`${JSON.stringify(message)}\n`);
    if (mode === 'partial') {
      const accent = data.indexOf(Buffer.from('ã'));
      const split = accent === -1 ? Math.floor(data.length / 2) : accent + 1;
      process.stdout.write(data.subarray(0, split));
      await setImmediate();
      process.stdout.write(data.subarray(split));
    } else process.stdout.write(data);
  });
};
input.on('line', (line) => {
  appendFileSync('requests.jsonl', `${line}\n`);
  const message = JSON.parse(line);
  if (mode === 'silent') return;
  if (message.method === 'initialize') {
    if (mode === 'bad-json') {
      process.stdout.write('not a JSON message\n');
      return;
    }
    if (mode === 'bad-utf8') {
      process.stdout.write(Buffer.from([0xff, 0x0a]));
      return;
    }
    if (mode === 'oversize') {
      process.stdout.write(Buffer.alloc(300 * 1024, 65));
      return;
    }
    if (mode === 'long-line') {
      process.stdout.write(Buffer.alloc(140 * 1024, 65));
      return;
    }
    if (mode === 'approval') {
      send({ id: 99, method: 'account/chatgptAuthTokens/refresh', params: {} });
      return;
    }
    if (mode === 'early-exit') {
      process.stdin.destroy();
      input.close();
      return;
    }
    send({
      id: message.id,
      result: {
        platformOs: 'linux',
        platformFamily: 'unix',
        codexHome: '/home/actor/.codex',
        userAgent: 'synthetic-bridge-fixture',
      },
    });
  } else if (message.method === 'command/exec') {
    const challenge = message.params.command[3];
    send({
      id: message.id,
      result: {
        exitCode: mode === 'qualification-failed' ? 1 : 0,
        stdout:
          mode === 'qualification-failed'
            ? ''
            : `${JSON.stringify({
                challenge: mode === 'qualification-forged' ? 'wrong-challenge' : challenge,
                writable: 2,
                denied: mode === 'qualification-unrestricted' ? 0 : 2,
              })}\n`,
        stderr: mode === 'qualification-failed' ? 'bwrap: namespace creation denied\n' : '',
      },
    });
  } else if (message.method === 'thread/start') {
    const response = globalThis.structuredClone(fixture[1]);
    response.id = message.id;
    response.result.sandbox = {
      type: 'workspaceWrite',
      writableRoots: ['/work'],
      networkAccess: false,
    };
    if (mode === 'weak-policy') response.result.approvalPolicy = 'on-request';
    send(response);
  } else if (message.method === 'turn/start') {
    send({ ...fixture[3], id: message.id });
    if (mode === 'token-stop') {
      send(fixture[4]);
      send(fixture[9]);
      return;
    }
    for (const event of fixture.slice(4)) {
      if (mode === 'partial' && event.params?.item?.type === 'agentMessage')
        event.params.item.text = 'ação';
      if (mode === 'trailing-usage' && event.method === 'thread/tokenUsage/updated') continue;
      send(event);
    }
    if (mode === 'trailing-usage') send(fixture[9]);
  }
});
input.on('close', () => {
  output.then(() => {
    if (mode === 'hold-shutdown') setInterval(() => {}, 1000);
    else process.exitCode = mode === 'nonzero-exit' ? 7 : 0;
  });
});
