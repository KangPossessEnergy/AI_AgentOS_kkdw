/**
 * 任务列表向单个条目传入的展示数据和回调。
 * @author Codex
 * @date 2026-12-21
 */
import type { Agent, Schedule } from '@/types/Dashboard';

// 收藏只需要任务标识，打开详情时传回完整的任务快照。
export interface TaskItemProps {
  task: Schedule;
  agents: Agent[]; // 按当前团队的顺序选择头像
  saved: boolean; // 当前数据源中是否已收藏
  toggle: (id: string) => void;
  open: (task: Schedule) => void;
}
