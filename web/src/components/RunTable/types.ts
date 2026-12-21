/**
 * 工作台与运行记录页共用的表格输入。
 * @author Codex
 * @date 2026-12-21
 */
import type { Agent, RunRow } from '@/types/Dashboard';

// 表格只展示调用方传来的记录，不重复请求或分页。
export interface RunTableProps {
  agents: Agent[]; // 团队顺序决定头像颜色，与侧栏保持一致
  rows: RunRow[]; // 已按开始时间排序，历史页只传当前页
  open: (row: RunRow) => void; // 点击行或用键盘激活任务名时打开运行详情
}

// 工作台可查看今天的最近记录，或回顾所选日期的记录。
export interface RecentProps extends RunTableProps {
  reviewing: boolean; // 回顾模式下，全部记录也要保留所选日期
  more: () => void; // 由工作台决定跳转时使用的筛选范围
}
