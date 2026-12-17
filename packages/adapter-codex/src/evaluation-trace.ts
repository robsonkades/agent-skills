import { AgentSkillsError, ErrorCode } from '@jvm-expert/core';

/** A projection of the locally generated 0.172.0 app-server v2 schemas, not a driver. */
export const CODEX_TRACE_FORMAT = 'codex-app-server-v2-journal';
export const CODEX_TRACE_VERSION = 'codex-cli 0.172.0';

type ObjectValue = Record<string, unknown>;
type Usage = { inputTokens: number; outputTokens: number; cachedTokens: number };

function invalid(message: string): never {
  throw new AgentSkillsError(ErrorCode.INVALID_PACKAGE, `Invalid native trace: ${message}`, {
    hints: ['Capture an entire fresh-thread duplex journal from the pinned app-server client'],
  });
}
function object(value: unknown): ObjectValue {
  if (value === null || typeof value !== 'object' || Array.isArray(value))
    invalid('expected an object');
  return value as ObjectValue;
}
function text(value: unknown): string {
  if (typeof value !== 'string' || value.length === 0) invalid('expected a nonempty string');
  return value;
}
function count(value: unknown): number {
  if (typeof value !== 'number' || !Number.isSafeInteger(value) || value < 0)
    invalid('expected a nonnegative safe integer');
  return value;
}
function requestId(value: unknown): string {
  if (typeof value === 'string') return `s:${text(value)}`;
  return `n:${count(value)}`;
}

export interface NativeToolResult {
  readonly line: number;
  readonly turnId: string;
  readonly id: string;
  readonly type: string;
  readonly status: string;
  readonly exitCode: number | null;
  /** Raw arguments/results remain in the hashed journal at this line. */
  readonly name: string;
}

export interface NativeTraceSummary {
  readonly format: string;
  readonly clientVersion: string;
  readonly model: string;
  readonly threadId: string;
  readonly clientTurns: number;
  readonly completedTurns: number;
  readonly usage: Usage | null;
  readonly tools: readonly NativeToolResult[];
  readonly ignoredMethods: readonly string[];
  readonly issues: readonly string[];
  readonly limitations: readonly string[];
}

/**
 * Only top-level server protocol messages carry observations. Model text and tool output
 * are opaque. The caller retains bytes/provenance; parsing cannot authenticate a producer.
 */
export function interpretCodexTrace(journal: string): NativeTraceSummary {
  if (journal.length === 0 || journal.length > 1024 * 1024) invalid('journal size out of bounds');
  const lines = journal.split(/\r?\n/);
  if (lines.at(-1) === '') lines.pop();
  if (lines.length > 4096) invalid('too many journal records');
  const requests = new Map<string, { method: string; params: ObjectValue; turnId?: string }>();
  const answered = new Set<string>();
  const ignored = new Set<string>();
  const turns = new Map<string, { completed: boolean; usage: boolean }>();
  const items = new Map<string, { turnId: string; type: string; completed: boolean }>();
  const tools: NativeToolResult[] = [];
  const issues: string[] = [];
  const limitations: string[] = [];
  let threadId: string | undefined;
  let notifiedThread: string | undefined;
  let model: string | undefined;
  let started = false;
  let activeTurn: string | null = null;
  let usage: Usage | null = null;
  let previousTotal = 0;
  let pendingTurn: string | null = null;

  for (const [offset, line] of lines.entries()) {
    let parsed: unknown;
    try {
      parsed = JSON.parse(line);
    } catch {
      invalid(`invalid JSON at line ${offset + 1}`);
    }
    const envelope = object(parsed);
    if (Object.keys(envelope).some((key) => !['direction', 'message'].includes(key)))
      invalid('unknown journal envelope field');
    const message = object(envelope.message);
    const direction = envelope.direction;
    if (!['client-to-server', 'server-to-client'].includes(String(direction)))
      invalid('unknown journal direction');
    if (message.jsonrpc !== undefined && message.jsonrpc !== '2.0')
      invalid('unknown JSON-RPC version');
    if (typeof message.method === 'string' && message.method.length > 0) {
      const method = message.method;
      const params = object(message.params ?? {});
      if (direction === 'client-to-server') {
        if (['thread/resume', 'thread/fork', 'thread/rollback', 'turn/steer'].includes(method))
          invalid('resumed, forked or modified conversations are outside this capture contract');
        if (Object.hasOwn(message, 'id')) {
          const id = requestId(message.id);
          if (requests.has(id)) invalid('duplicate client request ID');
          requests.set(id, { method, params });
        } else if (['thread/start', 'turn/start'].includes(method))
          invalid('request ID is missing');
        if (method === 'thread/start') {
          if (started || params.ephemeral !== true)
            invalid('one fresh ephemeral thread is required');
          started = true;
          model = text(params.model);
        } else if (method === 'turn/start') {
          if (
            threadId === undefined ||
            params.threadId !== threadId ||
            activeTurn !== null ||
            pendingTurn !== null
          )
            invalid('turn request is not for the idle captured thread');
          if (params.model !== undefined && params.model !== null && params.model !== model)
            invalid('model changed during the captured thread');
          pendingTurn = requestId(message.id);
        } else ignored.add(`client:${method}`);
        continue;
      }
      if (method === 'thread/started') {
        if (!started) invalid('thread notification precedes the thread request');
        const thread = object(params.thread);
        if (text(thread.cliVersion) !== '0.172.0') invalid('thread client version mismatch');
        if (thread.ephemeral !== true || !Array.isArray(thread.turns) || thread.turns.length !== 0)
          invalid('thread is not fresh and ephemeral');
        const id = text(thread.id);
        if (notifiedThread !== undefined || (threadId !== undefined && threadId !== id))
          invalid('duplicate or mixed thread identities');
        notifiedThread = id;
        // The correlated thread/start response, not this notification, establishes identity.
        continue;
      }
      if (
        ![
          'turn/started',
          'turn/completed',
          'thread/tokenUsage/updated',
          'item/started',
          'item/completed',
        ].includes(method)
      ) {
        ignored.add(`server:${method}`);
        continue;
      }
      if (Object.hasOwn(message, 'id')) invalid('a lifecycle notification cannot be a request');
      if (threadId === undefined || params.threadId !== threadId)
        invalid('mixed or unbound thread identity');
      if (method === 'turn/started') {
        const turn = object(params.turn);
        const id = text(turn.id);
        if (
          pendingTurn === null ||
          activeTurn !== null ||
          turns.has(id) ||
          turn.status !== 'inProgress'
        )
          invalid('duplicate, concurrent or unsolicited turn start');
        const request = requests.get(pendingTurn)!;
        if (request.turnId !== undefined && request.turnId !== id)
          invalid('turn response identity mismatch');
        request.turnId = id;
        pendingTurn = null;
        activeTurn = id;
        turns.set(id, { completed: false, usage: false });
        continue;
      }
      const id = method === 'turn/completed' ? text(object(params.turn).id) : text(params.turnId);
      const turn = turns.get(id);
      if (turn === undefined) invalid('event references an unknown turn');
      if (method === 'thread/tokenUsage/updated') {
        if (id !== [...turns.keys()].at(-1)) invalid('stale turn usage update');
        const total = object(object(params.tokenUsage).total);
        const current = {
          inputTokens: count(total.inputTokens),
          outputTokens: count(total.outputTokens),
          cachedTokens: count(total.cachedInputTokens),
        };
        const totalTokens = count(total.totalTokens);
        if (
          current.cachedTokens > current.inputTokens ||
          totalTokens < previousTotal ||
          !Number.isSafeInteger(current.inputTokens + current.outputTokens) ||
          totalTokens !== current.inputTokens + current.outputTokens ||
          (usage !== null &&
            Object.keys(current).some(
              (key) => current[key as keyof Usage] < usage![key as keyof Usage],
            ))
        )
          invalid('inconsistent or decreasing cumulative token totals');
        previousTotal = totalTokens;
        usage = current;
        turn.usage = true;
      } else if (method === 'turn/completed') {
        if (activeTurn !== id || turn.completed)
          invalid('duplicate or out-of-order turn completion');
        const status = object(params.turn).status;
        if (!['completed', 'failed', 'interrupted'].includes(String(status)))
          invalid('unknown terminal turn status');
        if (status !== 'completed') issues.push(`Turn ${id} reported ${status}`);
        if ([...items.values()].some((item) => item.turnId === id && !item.completed))
          issues.push(`Turn ${id} ended with unfinished items`);
        turn.completed = true;
        activeTurn = null;
      } else {
        if (activeTurn !== id) invalid('item event outside its active turn');
        const item = object(params.item);
        const itemId = text(item.id);
        const type = text(item.type);
        const itemKey = JSON.stringify([id, itemId]);
        const known = items.get(itemKey);
        if (method === 'item/started') {
          if (known !== undefined) invalid('duplicate item start');
          items.set(itemKey, { turnId: id, type, completed: false });
          continue;
        }
        if (known === undefined || known.completed || known.turnId !== id || known.type !== type)
          invalid('unmatched or duplicate item completion');
        known.completed = true;
        if (
          ![
            'commandExecution',
            'mcpToolCall',
            'fileChange',
            'userMessage',
            'agentMessage',
            'reasoning',
            'plan',
          ].includes(type)
        )
          issues.push(`Unsupported native item type ${type}; execution coverage is incomplete`);
        if (['commandExecution', 'mcpToolCall', 'fileChange'].includes(type)) {
          const status = text(item.status);
          if (
            !['completed', 'failed', 'declined'].includes(status) ||
            (type === 'mcpToolCall' && status === 'declined')
          )
            invalid('unknown terminal tool status');
          let exitCode: number | null = null;
          if (
            type === 'commandExecution' &&
            item.exitCode !== undefined &&
            item.exitCode !== null
          ) {
            if (!Number.isSafeInteger(item.exitCode)) invalid('invalid command exit code');
            exitCode = item.exitCode as number;
          }
          tools.push({
            line: offset + 1,
            turnId: id,
            id: itemId,
            type,
            status,
            exitCode,
            name: type === 'mcpToolCall' ? `${text(item.server)}/${text(item.tool)}` : type,
          });
        }
      }
    } else if (direction === 'server-to-client' && Object.hasOwn(message, 'id')) {
      const id = requestId(message.id);
      const request = requests.get(id);
      if (request === undefined || answered.has(id))
        invalid('unmatched or duplicate server response');
      answered.add(id);
      if (message.error !== undefined) {
        issues.push(`Request ${request.method} failed`);
        continue;
      }
      if (request.method === 'thread/start') {
        const result = object(message.result);
        const thread = object(result.thread);
        if (
          text(thread.cliVersion) !== '0.172.0' ||
          thread.ephemeral !== true ||
          (thread.forkedFromId !== undefined && thread.forkedFromId !== null) ||
          (thread.parentThreadId !== undefined && thread.parentThreadId !== null) ||
          !Array.isArray(thread.turns) ||
          thread.turns.length !== 0 ||
          result.model !== model
        )
          invalid('thread response differs from the pinned fresh-thread request');
        threadId = text(thread.id);
        if (notifiedThread !== undefined && notifiedThread !== threadId)
          invalid('mixed thread identities');
      } else if (request.method === 'turn/start') {
        const result = object(message.result);
        const returned = text(object(result.turn).id);
        // Notifications may precede or follow their matching request response.
        if (request.turnId !== undefined && returned !== request.turnId)
          invalid('turn response identity mismatch');
        request.turnId = returned;
      }
    } else if (direction === 'client-to-server' && Object.hasOwn(message, 'id')) {
      ignored.add('client:server-request-response');
    } else invalid('message is neither a protocol request, notification nor response');
  }
  if (threadId === undefined || model === undefined) invalid('correlated fresh thread is missing');
  if (
    turns.size === 0 ||
    pendingTurn !== null ||
    [...turns.values()].some((turn) => !turn.completed)
  )
    issues.push('Capture has no complete turn sequence');
  if ([...requests.entries()].some(([id]) => !answered.has(id)))
    issues.push('Capture has unanswered client requests');
  if (turns.size === 0 || [...turns.values()].some((turn) => !turn.usage)) {
    usage = null;
    limitations.push('Token totals are unavailable for one or more turns');
  }
  return {
    format: CODEX_TRACE_FORMAT,
    clientVersion: CODEX_TRACE_VERSION,
    model,
    threadId,
    clientTurns: turns.size,
    completedTurns: [...turns.values()].filter((turn) => turn.completed).length,
    usage,
    tools,
    ignoredMethods: [...ignored].sort(),
    issues,
    limitations,
  };
}
