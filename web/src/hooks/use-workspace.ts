/**
 * 定义布局与 Umi 子路由之间共享的数据和交互入口。
 * @author Codex
 * @date 2026-12-21
 */
import { useOutletContext } from 'umi';

import type { Workspace } from './use-dashboard';
import type { Agent, RunFilter, RunRow, Schedule } from '@/types/Dashboard';

// 页面通过回调通知布局打开详情或切换到对应的运行记录
export interface WorkspaceContext {
  workspace: Workspace;
  running: Set<string>; // 正在执行任务的智能体 ID，同一智能体只计一次
  openAgent: (agent: Agent) => void;
  openTask: (task: Schedule) => void;
  openRun: (run: RunRow) => void;
  showRuns: (filter: RunFilter) => void; // 将筛选条件写入历史记录页面的查询参数
}

/**
 * 读取当前路由上层布局提供的工作空间。
 * @returns 布局持有的快照及操作入口，不会为子页面重复拉取数据。
 */
export const useWorkspace = (): WorkspaceContext => useOutletContext<WorkspaceContext>();
