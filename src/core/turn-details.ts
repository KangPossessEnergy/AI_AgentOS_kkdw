/**
 * 将同一次 Codex 执行的补丁关联到看板。这里不运行 Git，也不读取工作树的当前内容。
 * @author Codex
 * @date 2026-12-21
 */
import { homedir } from 'node:os';
import { join } from 'node:path';
import { readdir } from 'node:fs/promises';

import { readSessionHistory } from './activity-history.js';
import type { ActivityRun, ActivityStep } from '../../shared/activity.js';

interface Origin {
  sessionId: string;
  workspaceDir: string;
  promptPrefix: string;
  sessionRoot?: string;
}

// Codex 的 UUIDv7 带有会话创建时间。续问可能跨日，只查该 ID 对应的日期目录。
async function findRollout({ sessionId, sessionRoot }: Origin): Promise<string | undefined> {
  if (!/^[0-9a-f]{8}-[0-9a-f]{4}-7[0-9a-f]{3}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(sessionId)) return;
  const root = sessionRoot ?? join(process.env.CODEX_HOME ?? join(homedir(), '.codex'), 'sessions');
  const time = Number.parseInt(sessionId.replaceAll('-', '').slice(0, 12), 16);
  const dirs = new Set<string>();
  for (const delta of [0, 86400000, -86400000]) {
    const date = new Date(time + delta);
    dirs.add(
      join(
        root,
        String(date.getFullYear()),
        String(date.getMonth() + 1).padStart(2, '0'),
        String(date.getDate()).padStart(2, '0'),
      ),
    );
  }
  for (const dir of dirs) {
    try {
      const files = await readdir(dir, { withFileTypes: true });
      const match = files.find(
        (file) =>
          file.isFile() &&
          file.name.startsWith('rollout-') &&
          file.name.endsWith(sessionId + '.jsonl'),
      );
      if (match) return join(dir, match.name);
    } catch (error) {
      if ((error as NodeJS.ErrnoException).code !== 'ENOENT') throw error;
    }
  }
}

/** 只打开已关联到机器人的指定会话。日志缺失不影响飞书回传。 */
export async function recordedTurns(origin: Origin, since?: string): Promise<ActivityRun[]> {
  const file = await findRollout(origin);
  return file ? readSessionHistory(file, { ...origin, since }) : [];
}

// 回顾数据使用 Codex 起止时间，实时消息的接收和回传时间包围实际执行区间。
function matches(run: ActivityRun, turn: ActivityRun, question?: string): boolean {
  if (!run.reply || run.reply !== turn.reply || !turn.finishedAt) return false;
  if (run.source === 'history')
    return run.receivedAt === turn.receivedAt && run.message === turn.message;
  const text =
    question ??
    run.message
      .replace(/^@\S+\s+/, '')
      .replace(/^\/codex\s+/, '')
      .trim();
  return (
    text === turn.message &&
    turn.receivedAt >= run.receivedAt &&
    turn.finishedAt <= (run.finishedAt ?? run.steps.at(-1)?.at ?? run.receivedAt)
  );
}

// 旧记录在开始事件只保存了动作名。仅在数量和顺序都吻合时，才向旧时间线补写操作明细。
function enrichTools(run: ActivityRun, operations: ActivityStep[]): boolean {
  const tools = run.steps.filter(
    (step) => step.kind === 'tool_start' && (step.text === '运行命令' || step.text === '修改文件'),
  );
  if (!tools.length && run.source === 'history') {
    run.steps = [...run.steps, ...operations].sort((a, b) => a.at.localeCompare(b.at));
    return true;
  }
  if (
    tools.length !== operations.length ||
    tools.some((step, i) => step.text !== operations[i].text)
  )
    return false;
  for (const [index, step] of tools.entries()) {
    const operation = operations[index];
    const end = run.steps[run.steps.indexOf(step) + 1];
    const outcome =
      end?.kind === 'tool_end' && end.text.startsWith(step.text)
        ? end.text.endsWith('失败')
          ? 'failed'
          : 'succeeded'
        : 'unknown';
    if (operation.command) step.command = operation.command;
    if (operation.files) step.files = operation.files;
    step.outcome = outcome;
  }
  return true;
}

/**
 * 只补充缺失信息，不替换实时命令、退出码、记录 ID 或回传状态。
 * 传入的记录和补丁必须已经执行同一套脱敏和路径转换。
 */
export function mergeTurnDetails(
  run: ActivityRun,
  turns: ActivityRun[],
  question?: string,
): boolean {
  const candidates = turns.filter((turn) => matches(run, turn, question));
  if (candidates.length !== 1) return false;
  const operations = candidates[0].steps.filter((step) => step.files?.length || step.command);
  if (!operations.length) return false;
  if (!run.steps.some((step) => step.files?.length || step.command))
    return enrichTools(run, operations);

  // 实时流可能只有路径，不带补丁。按同一路径的第几次编辑匹配，避免把不同编辑合为一次。
  const patches = operations.flatMap((step) => step.files ?? []);
  const changes = run.steps.flatMap((step) => step.files ?? []);
  let changed = false;
  for (const path of new Set(changes.map((file) => file.path))) {
    const files = changes.filter((file) => file.path === path);
    const matching = patches.filter((file) => file.path === path);
    if (files.length !== matching.length) continue;
    files.forEach((file, i) => {
      const patch = matching[i];
      if (file.diff || file.hidden || file.truncated || !patch.diff || patch.hidden) return;
      if (file.kind !== patch.kind && file.kind !== 'unknown' && patch.kind !== 'move') return;
      Object.assign(file, patch);
      changed = true;
    });
  }
  return changed;
}
