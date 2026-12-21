/**
 * 把飞书任务合并到本地运行历史，保持原定时任务和执行计划不变。
 * @author Codex
 * @date 2026-12-21
 */
import { getRows } from './dashboard';
import type { ActivityRun } from '@/types/Activity';
import type { DashboardData, RunRow } from '@/types/Dashboard';

// 仅用作历史筛选值，不写入定时任务列表。
export const FEISHU_TASK = 'feishu:developer1';

const STATUS: Record<ActivityRun['status'], RunRow['status']> = {
  received: 'running',
  running: 'running',
  replying: 'running',
  succeeded: 'succeeded',
  failed: 'failed',
  interrupted: 'failed',
  handled: 'skipped',
};

/**
 * 命令帮助与忙碌提示保留在飞书实况，不计入 Codex 任务执行总数。
 * @param data - 本地计划和原有的运行记录。
 * @param activity - 单任务开发者的快照，演示模式不传入。
 * @returns 按时间倒序排列的历史行，飞书记录保留跳转到独立详情所需的本地标识。
 */
export const workspaceRows = (data: DashboardData, activity?: ActivityRun[]): RunRow[] => {
  const rows = getRows(data);
  if (!activity?.length) return rows;
  const agent = data.agents.find((item) => item.id === 'developer1');
  for (const run of activity) {
    if (run.status === 'handled') continue;
    const text = run.message.replace(/\s+/g, ' ').trim();
    const label = text.length > 32 ? text.slice(0, 32) + '…' : text;
    rows.push({
      id: FEISHU_TASK + ':' + run.id,
      scheduleId: FEISHU_TASK,
      agent,
      activityId: run.id,
      activityTitle: '飞书 · ' + (label || '单任务开发者'),
      startedAt: run.receivedAt,
      completedAt: run.finishedAt,
      status: STATUS[run.status],
    });
  }
  return rows.sort((a, b) => Date.parse(b.startedAt) - Date.parse(a.startedAt));
};
