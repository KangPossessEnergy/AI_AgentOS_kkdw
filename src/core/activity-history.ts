/**
 * 从指定的 Codex exec 会话中恢复机器人已经完成的公开问答。
 * @author Codex
 * @date 2026-12-21
 */
import { z } from 'zod';
import { createReadStream } from 'node:fs';
import { resolve } from 'node:path';
import { createInterface } from 'node:readline';

import { codexFiles } from '../cli/codex-changes.js';
import { extractOperations } from './codex-operations.js';
import type { ActivityFile } from '../../shared/activity.js';
import type { ActivityRun, ActivityStep } from './bot-activity.js';

// 调用方从机器人的会话登记表取得标识和目录，并按执行时的格式组装完整前缀。
interface SessionOptions {
  sessionId: string;
  workspaceDir: string;
  promptPrefix: string;
  since?: string; // 实时回填只解析本次任务开始后的工具调用
}

// 仅在收到同一轮次的完成事件后生成记录，避免把中断时的进度误当最终回复。
interface Turn {
  id: string;
  totalTokens?: number;
  message?: string;
  answer?: string;
  steps: ActivityStep[];
  items: Map<string, ActivityStep>;
  legacy: ActivityStep[];
  pending: Map<string, ActivityStep[]>;
}

const ROW = z.object({
  timestamp: z.iso.datetime({ offset: true }).transform((value) => new Date(value).toISOString()),
  type: z.string(),
  payload: z.record(z.string(), z.unknown()),
});
const TURN_ID = z.uuid();
const THREAD_USAGE = z.object({ total_tokens: z.number().int().nonnegative() });
// 只选取公开操作字段，排除原始输出、推理、MCP 参数及返回值。
const TOOL_ITEM = z.object({
  id: z.string().min(1),
  type: z.enum(['CommandExecution', 'FileChange', 'McpToolCall', 'WebSearch']),
  command: z.union([z.string(), z.array(z.string())]).optional(),
  exit_code: z.number().int().nullish(),
  changes: z.unknown().optional(),
  status: z.string().optional(),
});

// JSONL 可能在最后一行写到一半。损坏的行不能与前一轮拼接。
const parseRow = (line: string): z.infer<typeof ROW> | undefined => {
  try {
    return ROW.safeParse(JSON.parse(line)).data;
  } catch {
    return undefined;
  }
};

// 只确认调用是否有回执，不回传输出。包装脚本结束不能证明每个命令的退出码。
function collectOperation(turn: Turn, row: z.infer<typeof ROW>): void {
  const { payload, timestamp: at } = row;
  const id = payload.call_id;
  if (!turn.message || typeof id !== 'string') return;
  if (payload.type === 'custom_tool_call_output' || payload.type === 'function_call_output') {
    const steps = turn.pending.get(id);
    turn.pending.delete(id);
    if (!steps) return;
    const first = Array.isArray(payload.output) ? payload.output[0]?.text : payload.output;
    if (typeof first === 'string' && /^Script (?:failed|running)/.test(first)) return;
    turn.legacy.push(...steps);
    return;
  }
  if (payload.status === 'failed') return;
  const operations = extractOperations(payload);
  if (operations.length)
    turn.pending.set(
      id,
      operations.map((op) => ({
        at,
        kind: 'tool_start',
        text: 'command' in op ? '运行命令' : '修改文件',
        outcome: 'unknown',
        ...op,
      })),
    );
}

// 保留带空格的参数边界，避免脱敏时只隐藏口令的第一个词。常见 shell 包装只展示原命令。
function commandText(command: string | string[] | undefined): string | undefined {
  if (!Array.isArray(command)) return command;
  if (
    command.length === 3 &&
    /(?:^|[/\\])(?:zsh|sh|bash|cmd(?:\.exe)?)$/i.test(command[0]) &&
    ['-c', '-lc', '/c'].includes(command[1])
  )
    return command[2];
  return command.map((arg) => (/\s/.test(arg) ? JSON.stringify(arg) : arg)).join(' ');
}

// 同一条完成事件可以重放。不同工具即使命令完全相同，也按各自的编号单独保留。
function collectCompletedItem(turn: Turn, row: z.infer<typeof ROW>, sessionId: string): void {
  const { payload, timestamp } = row;
  if (!turn.message || payload.turn_id !== turn.id) return;
  if (payload.thread_id !== undefined && payload.thread_id !== sessionId) return;
  const item = TOOL_ITEM.safeParse(payload.item).data;
  if (!item || turn.items.has(item.id)) return;
  const start = payload.started_at_ms;
  const at =
    typeof start === 'number' &&
    start >= Date.parse(turn.steps[0].at) &&
    start <= Date.parse(timestamp)
      ? new Date(start).toISOString()
      : timestamp;
  const step: ActivityStep = { at, kind: 'tool_start', text: '', outcome: 'unknown' };
  if (item.type === 'CommandExecution') {
    step.command = commandText(item.command);
    if (!step.command?.trim()) return;
    step.text = '运行命令';
    if (item.exit_code != null) step.exitCode = item.exit_code;
  } else if (item.type === 'FileChange') {
    step.files = codexFiles(item);
    if (!step.files.length) return;
    step.text = '修改文件';
  } else {
    step.text = item.type === 'McpToolCall' ? '调用外部工具' : '搜索资料';
  }
  if (item.status === 'failed' || (step.exitCode !== undefined && step.exitCode !== 0)) {
    step.outcome = 'failed';
  } else if (item.status === 'completed' || step.exitCode === 0) {
    step.outcome = 'succeeded';
  }
  turn.items.set(item.id, step);
}

// 结构化事件经常使用绝对路径，脚本通常使用相对路径。只做词法比对，不打开任何工作区文件。
function groupChanges(steps: ActivityStep[], workspaceDir: string): Map<string, ActivityFile[]> {
  const groups = new Map<string, ActivityFile[]>();
  for (const step of [...steps].sort((a, b) => a.at.localeCompare(b.at))) {
    for (const file of step.files ?? []) {
      const key = resolve(workspaceDir, file.path);
      const files = groups.get(key) ?? [];
      files.push(file);
      groups.set(key, files);
    }
  }
  return groups;
}

// 旧日志只有脚本回执。混合日志按操作类型优先采用实际完成事件，避免把脚本包装层再计一次。
function turnOperations(turn: Turn, workspaceDir: string): ActivityStep[] {
  const items = [...turn.items.values()];
  if (!items.length) return turn.legacy;
  const commands = items.some((step) => step.command);
  const files = items.some((step) => step.files);
  if (files && turn.legacy.some((step) => step.files)) {
    const patches = groupChanges(turn.legacy, workspaceDir);
    for (const [path, edits] of groupChanges(items, workspaceDir)) {
      const matching = patches.get(path);
      // 相同路径可能连续改动多次。次数不符时不能推断缺失的补丁属于哪次编辑。
      if (!matching || matching.length !== edits.length) continue;
      edits.forEach((file, index) => {
        const patch = matching[index];
        if (file.diff || !patch.diff) return;
        if (file.kind !== 'unknown' && file.kind !== patch.kind) return;
        if (
          file.previousPath &&
          (!patch.previousPath ||
            resolve(workspaceDir, file.previousPath) !== resolve(workspaceDir, patch.previousPath))
        )
          return;
        file.diff = patch.diff;
        if (file.kind === 'unknown') file.kind = patch.kind;
        if (patch.previousPath) file.previousPath ??= patch.previousPath;
      });
    }
  }
  return [...items, ...turn.legacy.filter((step) => (step.command ? !commands : !files))];
}

// 不采集推理或系统上下文，仅匹配带有任务前缀的用户输入与公开答复。
const collectMessage = (turn: Turn, row: z.infer<typeof ROW>, prefix: string): void => {
  const { role, phase, content } = row.payload;
  if (row.payload.type !== 'message') return collectOperation(turn, row);
  if (!Array.isArray(content)) return;
  if (role === 'user') {
    for (const part of content) {
      if (
        part?.type === 'input_text' &&
        typeof part.text === 'string' &&
        part.text.startsWith(prefix)
      ) {
        turn.message = part.text.slice(prefix.length).trim();
      }
    }
    return;
  }
  if (!turn.message || role !== 'assistant' || (phase !== 'commentary' && phase !== 'final_answer'))
    return;
  const text = content
    .filter((part) => part?.type === 'output_text' && typeof part.text === 'string')
    .map((part) => part.text)
    .join('');
  if (!text.trim()) return;
  if (phase === 'final_answer') turn.answer = text;
  else turn.steps.push({ at: row.timestamp, kind: 'progress', text });
};

// Codex 的完成记录只能证明回答已生成，不能证明飞书收到了卡片。
const finishTurn = (
  turn: Turn,
  row: z.infer<typeof ROW>,
  workspaceDir: string,
): ActivityRun | undefined => {
  const { turn_id, last_agent_message } = row.payload;
  const reply = turn.answer ?? (typeof last_agent_message === 'string' ? last_agent_message : '');
  if (turn.id !== turn_id || !turn.message || !reply.trim()) return;
  const operations = turnOperations(turn, workspaceDir);
  turn.steps.push(...operations);
  turn.steps.push({ at: row.timestamp, kind: 'generated', text: 'Codex 已生成最终回复' });
  return {
    id: turn.id,
    source: 'history',
    receivedAt: turn.steps[0].at,
    finishedAt: row.timestamp,
    message: turn.message,
    reply,
    status: 'succeeded',
    delivery: 'unknown',
    ...(turn.items.size ? { toolCount: operations.length } : {}),
    ...(turn.totalTokens === undefined ? {} : { totalTokens: turn.totalTokens }),
    steps: turn.steps.sort((a, b) => a.at.localeCompare(b.at)),
  };
};

/**
 * 只读取明确关联的单个会话文件，不搜索其他 Codex 会话。
 * @param file - 调用方指定的 JSONL 文件。
 * @param options - 预期的会话、工作目录和机器人任务前缀。
 * @returns 新到旧的完整问答。历史没有飞书收件时间，用 Codex 开始时间近似。
 * @throws 文件读取失败时将异常交给导入方。
 */
export async function readSessionHistory(
  file: string,
  options: SessionOptions,
): Promise<ActivityRun[]> {
  const { sessionId, workspaceDir, promptPrefix } = options;
  if (!sessionId || !workspaceDir || !promptPrefix.trim()) return [];
  const runs = new Map<string, ActivityRun>();
  const input = createReadStream(file);
  const lines = createInterface({ input, crlfDelay: Infinity });
  let verified = false;
  let turn: Turn | undefined;
  try {
    for await (const line of lines) {
      if (!line.trim()) continue;
      const row = parseRow(line);
      if (!row) {
        turn = undefined;
        continue;
      }
      const { type, timestamp, payload } = row;
      if (type === 'session_meta') {
        if (payload.id !== sessionId || payload.cwd !== workspaceDir || payload.source !== 'exec')
          return [];
        verified = true;
        turn = undefined;
      } else if (!verified) return [];
      else if (type === 'event_msg' && payload.type === 'task_started') {
        const id = TURN_ID.safeParse(payload.turn_id).data;
        const steps: ActivityStep[] = [{ at: timestamp, kind: 'started', text: 'Codex 开始执行' }];
        turn =
          id && (!options.since || timestamp >= options.since)
            ? { id, steps, items: new Map(), legacy: [], pending: new Map() }
            : undefined;
      } else if (turn && type === 'response_item') {
        collectMessage(turn, row, promptPrefix);
      } else if (
        turn &&
        type === 'token_usage_record' &&
        payload.turn_id === turn.id &&
        payload.thread_id === sessionId
      ) {
        // 飞书终卡的统计口径是整个会话的累计量。只提取这个数值。
        const usage = THREAD_USAGE.safeParse(payload.thread_token_usage);
        if (usage.success) turn.totalTokens = usage.data.total_tokens;
      } else if (turn && type === 'event_msg' && payload.type === 'item_completed') {
        collectCompletedItem(turn, row, sessionId);
      } else if (turn && type === 'event_msg' && payload.type === 'task_complete') {
        const run = finishTurn(turn, row, workspaceDir);
        if (run) runs.set(run.id, run);
        turn = undefined;
      } else if (
        type === 'event_msg' &&
        (payload.type === 'turn_aborted' || payload.type === 'task_failed')
      ) {
        turn = undefined;
      }
    }
  } finally {
    input.destroy();
  }
  return [...runs.values()].sort((a, b) => b.receivedAt.localeCompare(a.receivedAt));
}
