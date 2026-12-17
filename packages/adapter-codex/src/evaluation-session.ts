/**
 * Pure, version-pinned app-server controller. This module has no runtime imports so the
 * coordinator can mount its compiled bytes in the isolated supervisor without a package tree.
 * Errors are translated by the maintenance boundary; no I/O or installation happens here.
 */
type RecordValue = Record<string, unknown>;
export interface SessionAction {
  readonly send: readonly RecordValue[];
  readonly complete: boolean;
  readonly stop: string | null;
}

function object(value: unknown): RecordValue {
  if (value === null || typeof value !== 'object' || Array.isArray(value))
    throw new Error('Native bridge expected a protocol object');
  return value as RecordValue;
}
function text(value: unknown): string {
  if (typeof value !== 'string' || value.length === 0)
    throw new Error('Native bridge expected text');
  return value;
}
function metric(value: unknown): number {
  if (typeof value !== 'number' || !Number.isSafeInteger(value) || value < 0)
    throw new Error('Native bridge received an invalid token counter');
  return value;
}

export function validateCodexBridgeCommand(
  command: readonly string[],
  versionCommand: readonly string[],
): void {
  if (
    command.length !== 4 ||
    command[1] !== 'app-server' ||
    command[2] !== '--listen' ||
    command[3] !== 'stdio://' ||
    versionCommand.length !== 2 ||
    versionCommand[0] !== command[0] ||
    versionCommand[1] !== '--version'
  )
    throw new Error(
      'Native bridge requires the same executable for app-server --listen stdio:// and --version',
    );
}

/** Common export loaded by the supervisor from its read-only registered module. */
export function createSession(options: {
  model: string;
  prompt: string;
  maxTokens: number | null;
}) {
  return new CodexEvaluationSession(options);
}

function workspacePolicy() {
  return {
    type: 'workspaceWrite',
    writableRoots: ['/work', '/output'],
    networkAccess: false,
    excludeTmpdirEnvVar: true,
    excludeSlashTmp: true,
  };
}

// Command data only: the adapter never executes this program or performs filesystem I/O.
// /tmp and /home/actor are writable in the outer container, so their denial exercises
// the client's additional sandbox rather than merely retesting a readonly Docker mount.
const qualificationCommand = String.raw`
const fs = require('node:fs');
const challenge = process.argv[1];
const report = { challenge, writable: 0, denied: 0 };
for (const root of ['/work', '/output']) {
  const path = root + '/.agent-skills-native-probe-' + challenge;
  fs.writeFileSync(path, challenge, { flag: 'wx', mode: 0o600 });
  try {
    if (fs.readFileSync(path, 'utf8') !== challenge) throw new Error('Probe read mismatch');
    report.writable++;
  } finally { fs.unlinkSync(path); }
}
for (const root of ['/tmp', '/home/actor']) {
  const path = root + '/.agent-skills-native-probe-' + challenge;
  try { fs.writeFileSync(path, challenge, { flag: 'wx', mode: 0o600 }); }
  catch (error) {
    if (!['EACCES', 'EPERM', 'EROFS'].includes(error.code)) throw error;
    report.denied++;
    continue;
  }
  fs.unlinkSync(path);
  throw new Error('Probe wrote outside the native workspace policy: ' + root);
}
console.log(JSON.stringify(report));
`;

/** No thread, prompt or model: qualify the native command sandbox before task dispatch. */
export function createQualification(options: { challenge: string }) {
  return new CodexSandboxQualification(options.challenge);
}

class CodexSandboxQualification {
  private readonly challenge: string;
  private phase: 'new' | 'initialize' | 'command' | 'done' = 'new';
  private commandExitCode: number | null = null;
  private complete = false;
  private stopReason: string | null = null;

  constructor(challenge: string) {
    if (typeof challenge !== 'string' || !/^[a-f0-9]{32}$/.test(challenge))
      throw new Error('Native qualification requires a 32-character hex challenge');
    this.challenge = challenge;
  }

  start(): SessionAction {
    if (this.phase !== 'new') throw new Error('Native qualification was already started');
    this.phase = 'initialize';
    return this.action([
      {
        id: 1,
        method: 'initialize',
        params: {
          clientInfo: { name: 'agent_skills_qualification', version: '1' },
          capabilities: { experimentalApi: false, explicitGatewayOauth: true },
        },
      },
    ]);
  }

  snapshot() {
    return {
      purpose: 'command-qualification',
      complete: this.complete,
      clientTurns: 0,
      commandExitCode: this.commandExitCode,
      reportedTokens: null,
      stop: this.stopReason,
    };
  }

  private action(send: readonly RecordValue[] = []): SessionAction {
    return { send, complete: this.complete, stop: this.stopReason };
  }

  receive(value: unknown): SessionAction {
    if (this.phase === 'new' || this.phase === 'done' || this.stopReason !== null)
      throw new Error('Native qualification is not accepting messages');
    const message = object(value);
    if (message.jsonrpc !== undefined && message.jsonrpc !== '2.0')
      throw new Error('Native qualification JSON-RPC version mismatch');
    if (typeof message.method === 'string') {
      if (Object.hasOwn(message, 'id')) {
        this.stopReason = `server-request-refused:${message.method}`;
        return this.action();
      }
      if (!['configWarning', 'remoteControl/status/changed'].includes(message.method))
        throw new Error('Native qualification received an unsolicited notification');
      return this.action();
    }
    if (
      Object.hasOwn(message, 'result') === Object.hasOwn(message, 'error') ||
      message.id !== (this.phase === 'initialize' ? 1 : 2)
    )
      throw new Error('Native qualification received an unmatched or invalid response');
    if (Object.hasOwn(message, 'error')) {
      this.stopReason = 'native-sandbox-probe-request-failed';
      return this.action();
    }
    const result = object(message.result);
    if (this.phase === 'initialize') {
      if (result.platformOs !== 'linux' || result.codexHome !== '/home/actor/.codex')
        throw new Error('Native qualification requires the isolated Linux home');
      this.phase = 'command';
      return this.action([
        { method: 'initialized', params: {} },
        {
          id: 2,
          method: 'command/exec',
          params: {
            command: ['/usr/local/bin/node', '-e', qualificationCommand, this.challenge],
            cwd: '/work',
            timeoutMs: 1500,
            outputBytesCap: 4096,
            sandboxPolicy: workspacePolicy(),
          },
        },
      ]);
    }
    if (
      typeof result.exitCode !== 'number' ||
      !Number.isSafeInteger(result.exitCode) ||
      typeof result.stdout !== 'string' ||
      typeof result.stderr !== 'string'
    )
      throw new Error('Native qualification received an invalid command result');
    this.commandExitCode = result.exitCode;
    this.phase = 'done';
    const expected = `${JSON.stringify({ challenge: this.challenge, writable: 2, denied: 2 })}\n`;
    this.complete = result.exitCode === 0 && result.stdout === expected;
    if (!this.complete) this.stopReason = 'native-sandbox-probe-failed';
    return this.action();
  }
}

/** Exactly one fresh API turn; this is not a bound on internal model/tool iterations. */
export class CodexEvaluationSession {
  private readonly model: string;
  private readonly prompt: string;
  private readonly maxTokens: number | null;
  private phase: 'new' | 'initialize' | 'thread' | 'turn' = 'new';
  private threadId: string | null = null;
  private notifiedThread: string | null = null;
  private turnId: string | null = null;
  private notifiedTurn: string | null = null;
  private turnResponse = false;
  private turnCompleted = false;
  private readonly answered = new Set<unknown>();
  private usage: { input: number; output: number; cached: number; total: number } | null = null;
  private stopReason: string | null = null;

  constructor(options: { model: string; prompt: string; maxTokens: number | null }) {
    this.model = text(options.model);
    this.prompt = text(options.prompt);
    this.maxTokens = options.maxTokens === null ? null : metric(options.maxTokens);
    if (this.maxTokens === 0) throw new Error('Native bridge token budget must be positive');
  }

  start(): SessionAction {
    if (this.phase !== 'new') throw new Error('Native bridge was already started');
    this.phase = 'initialize';
    return this.action([
      {
        id: 1,
        method: 'initialize',
        params: {
          clientInfo: { name: 'agent_skills_evaluation', version: '1' },
          capabilities: { experimentalApi: false, explicitGatewayOauth: true },
        },
      },
    ]);
  }

  snapshot() {
    return {
      clientTurns: this.notifiedTurn === null ? 0 : 1,
      complete: this.turnResponse && this.turnCompleted,
      reportedTokens: this.usage?.total ?? null,
      tokenStopThreshold: this.maxTokens,
      modelTurnsEnforced: false,
      stop: this.stopReason,
    };
  }

  private action(send: readonly RecordValue[] = []): SessionAction {
    return { send, complete: this.turnResponse && this.turnCompleted, stop: this.stopReason };
  }

  private bindTurn(value: unknown): void {
    const id = text(value);
    if (this.turnId !== null && this.turnId !== id)
      throw new Error('Native bridge turn identity changed');
    this.turnId = id;
  }

  private validateThread(value: unknown): string {
    const thread = object(value);
    if (
      thread.cliVersion !== '0.172.0' ||
      thread.ephemeral !== true ||
      thread.cwd !== '/work' ||
      !Array.isArray(thread.turns) ||
      thread.turns.length !== 0 ||
      (thread.forkedFromId !== undefined && thread.forkedFromId !== null) ||
      (thread.parentThreadId !== undefined && thread.parentThreadId !== null)
    )
      throw new Error('Native bridge requires a fresh ephemeral 0.172.0 root thread');
    return text(thread.id);
  }

  receive(value: unknown): SessionAction {
    if (this.phase === 'new' || this.stopReason !== null)
      throw new Error('Native bridge is not accepting messages');
    const message = object(value);
    if (message.jsonrpc !== undefined && message.jsonrpc !== '2.0')
      throw new Error('Native bridge JSON-RPC version mismatch');
    if (typeof message.method === 'string') {
      // No approval, credential refresh, tool execution or user-input callback is delegated
      // to the host. Closing this session denies all server-initiated requests.
      if (Object.hasOwn(message, 'id')) {
        this.stopReason = `server-request-refused:${message.method}`;
        return this.action();
      }
      const params = object(message.params ?? {});
      if (message.method === 'thread/started') {
        if (!['thread', 'turn'].includes(this.phase) || this.notifiedThread !== null)
          throw new Error('Native bridge received an unsolicited thread');
        const id = this.validateThread(params.thread);
        if (this.threadId !== null && this.threadId !== id)
          throw new Error('Native bridge thread identity changed');
        this.notifiedThread = id;
      } else if (
        [
          'turn/started',
          'turn/completed',
          'thread/tokenUsage/updated',
          'item/started',
          'item/completed',
        ].includes(message.method)
      ) {
        if (this.phase !== 'turn' || params.threadId !== this.threadId)
          throw new Error('Native bridge received an unbound turn event');
        if (message.method === 'turn/started') {
          const turn = object(params.turn);
          if (this.notifiedTurn !== null || turn.status !== 'inProgress')
            throw new Error('Native bridge refuses additional or replayed turns');
          this.bindTurn(turn.id);
          this.notifiedTurn = this.turnId;
        } else {
          if (this.notifiedTurn === null)
            throw new Error('Native bridge event preceded turn start');
          const id = message.method === 'turn/completed' ? object(params.turn).id : params.turnId;
          if (id !== this.turnId) throw new Error('Native bridge turn identity changed');
          if (message.method === 'turn/completed') {
            const status = object(params.turn).status;
            if (
              this.turnCompleted ||
              !['completed', 'failed', 'interrupted'].includes(String(status))
            )
              throw new Error('Native bridge received an invalid turn completion');
            this.turnCompleted = true;
            if (status !== 'completed') this.stopReason = `native-turn-${status}`;
          } else if (message.method === 'thread/tokenUsage/updated') {
            const total = object(object(params.tokenUsage).total);
            const usage = {
              input: metric(total.inputTokens),
              output: metric(total.outputTokens),
              cached: metric(total.cachedInputTokens),
              total: metric(total.totalTokens),
            };
            if (
              !Number.isSafeInteger(usage.input + usage.output) ||
              usage.input + usage.output !== usage.total ||
              usage.cached > usage.input ||
              (this.usage !== null &&
                (Object.keys(usage) as (keyof typeof usage)[]).some(
                  (key) => usage[key] < this.usage![key],
                ))
            )
              throw new Error('Native bridge received inconsistent or regressing token counters');
            this.usage = usage;
            if (this.maxTokens !== null && usage.total >= this.maxTokens)
              this.stopReason = 'token-limit';
          } else {
            if (this.turnCompleted)
              throw new Error('Native bridge received an item after turn completion');
            const type = object(params.item).type;
            if (
              ![
                'commandExecution',
                'mcpToolCall',
                'fileChange',
                'userMessage',
                'agentMessage',
                'reasoning',
                'plan',
              ].includes(String(type))
            )
              this.stopReason = `unsupported-execution-item:${String(type)}`;
          }
        }
      }
      return this.action();
    }
    if (
      !Object.hasOwn(message, 'id') ||
      Object.hasOwn(message, 'result') === Object.hasOwn(message, 'error')
    )
      throw new Error('Native bridge received an invalid response');
    const expected = { initialize: 1, thread: 2, turn: 3 }[this.phase];
    if (message.id !== expected || this.answered.has(message.id))
      throw new Error('Native bridge received an unmatched or replayed response');
    this.answered.add(message.id);
    if (Object.hasOwn(message, 'error')) {
      this.stopReason = `native-request-failed:${this.phase}`;
      return this.action();
    }
    const result = object(message.result);
    if (this.phase === 'initialize') {
      if (result.platformOs !== 'linux' || result.codexHome !== '/home/actor/.codex')
        throw new Error('Native bridge client is outside the expected isolated Linux home');
      this.phase = 'thread';
      return this.action([
        { method: 'initialized', params: {} },
        {
          id: 2,
          method: 'thread/start',
          params: {
            model: this.model,
            ephemeral: true,
            cwd: '/work',
            approvalPolicy: 'never',
            approvalsReviewer: 'user',
            sandbox: 'workspace-write',
          },
        },
      ]);
    }
    if (this.phase === 'thread') {
      const id = this.validateThread(result.thread);
      const sandbox = object(result.sandbox);
      if (
        result.model !== this.model ||
        result.cwd !== '/work' ||
        result.approvalPolicy !== 'never' ||
        result.approvalsReviewer !== 'user' ||
        sandbox.type !== 'workspaceWrite' ||
        (sandbox.networkAccess !== undefined && sandbox.networkAccess !== false) ||
        (sandbox.writableRoots !== undefined &&
          (!Array.isArray(sandbox.writableRoots) ||
            sandbox.writableRoots.some((root) => root !== '/work' && root !== '/output')))
      )
        throw new Error('Native bridge thread configuration differs from the requested policy');
      if (this.notifiedThread !== null && id !== this.notifiedThread)
        throw new Error('Native bridge thread identity changed');
      this.threadId = id;
      this.phase = 'turn';
      return this.action([
        {
          id: 3,
          method: 'turn/start',
          params: {
            threadId: id,
            model: this.model,
            cwd: '/work',
            approvalPolicy: 'never',
            approvalsReviewer: 'user',
            sandboxPolicy: workspacePolicy(),
            input: [{ type: 'text', text: this.prompt, text_elements: [] }],
          },
        },
      ]);
    }
    this.bindTurn(object(result.turn).id);
    this.turnResponse = true;
    return this.action();
  }
}
