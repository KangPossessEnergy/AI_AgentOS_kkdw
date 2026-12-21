/**
 * 从指定的 Codex exec 会话中恢复单机器人已经完成的公开问答。
 * @author Codex
 * @date 2026-12-21
 */
import { z } from 'zod';
import { createReadStream } from 'node:fs';
import { createInterface } from 'node:readline';

import { extractOperations } from './codex-operations.js';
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
  message?: string;
  answer?: string;
  steps: ActivityStep[];
  pending: Map<string, ActivityStep[]>;
}

const ROW = z.object({
  timestamp: z.iso.datetime({ offset: true }).transform((value) => new Date(value).toISOString()),
  type: z.string(),
  payload: z.record(z.string(), z.unknown()),
});
const TURN_ID = z.uuid();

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
    turn.steps.push(...steps);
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

// 不采集推理或系统上下文，仅匹配带有单任务前缀的用户输入与公开答复。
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
const finishTurn = (turn: Turn, row: z.infer<typeof ROW>): ActivityRun | undefined => {
  const { turn_id, last_agent_message } = row.payload;
  const reply = turn.answer ?? (typeof last_agent_message === 'string' ? last_agent_message : '');
  if (turn.id !== turn_id || !turn.message || !reply.trim()) return;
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
            ? { id, steps, pending: new Map() }
            : undefined;
      } else if (turn && type === 'response_item') {
        collectMessage(turn, row, promptPrefix);
      } else if (turn && type === 'event_msg' && payload.type === 'task_complete') {
        const run = finishTurn(turn, row);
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
