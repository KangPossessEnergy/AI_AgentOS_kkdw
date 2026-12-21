/**
 * 运行记录页向筛选栏提供的查询条件和操作。
 * @author Codex
 * @date 2026-12-21
 */
import type { Agent, RunFilter, Schedule } from '@/types/Dashboard';

// 生产页面从地址栏读取条件，示例可以在内存中维护同一份数据。
export interface RunFiltersProps {
  agents: Agent[];
  schedules: Schedule[];
  includeActivity?: boolean; // 本地模式下可单独筛选飞书触发的任务
  filter: RunFilter; // 已生效的范围，未设置的字段不限制查询
  update: (change: RunFilter) => void; // 只上报改动的条件，由父页面合并
  reset: () => void; // 用户请求清除所有筛选条件
}
