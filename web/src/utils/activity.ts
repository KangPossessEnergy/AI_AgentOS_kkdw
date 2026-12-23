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

// 等待用户确认、主动取消及直接回复只在飞书实况展示，避免影响任务统计。
const STATUS: Record<ActivityRun['status'], RunRow['status'] | null> = {
  received: 'running',
  running: 'running',
  replying: 'running',
  waiting: null,
  succeeded: 'succeeded',
  failed: 'failed',
  cancelled: null,
  interrupted: 'failed',
  handled: null,
};

/**
 * 合并本地计划记录与可计入工作台统计的飞书执行记录。
 * @param data - 本地计划和原有的运行记录。
 * @param activity - 单任务开发者的快照，演示模式不传入。
 * @returns 按时间倒序排列的历史行，飞书记录保留跳转到独立详情所需的本地标识。
 */
export const workspaceRows = (data: DashboardData, activity?: ActivityRun[]): RunRow[] => {
  const rows = getRows(data);
  if (!activity?.length) return rows;
  const agent = data.agents.find((item) => item.id === 'developer1');
  for (const run of activity) {
    const status = STATUS[run.status];
    if (!status) continue;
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
      status,
    });
  }
  return rows.sort((a, b) => Date.parse(b.startedAt) - Date.parse(a.startedAt));
};
