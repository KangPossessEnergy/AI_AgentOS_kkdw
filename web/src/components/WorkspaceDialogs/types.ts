/**
 * 工作区弹窗、表单和面板间跳转的参数约定。
 * @author Codex
 * @date 2026-12-21
 */
import type { Source, Workspace } from '@/hooks/use-dashboard';
import type { Agent, DashboardData, RunFilter, RunRow, Schedule } from '@/types/Dashboard';

/**
 * 搜索、设置和通知共用工作区数据，详情携带点击时的记录。
 * 编辑器传入任务时修改原计划，只传智能体时为该成员新建计划。
 */
export type Panel =
  | { type: 'search' | 'settings' | 'alerts' }
  | { type: 'agent'; agent: Agent }
  | { type: 'run'; run: RunRow }
  | { type: 'task'; task: Schedule }
  | { type: 'editor'; task?: Schedule; agentId?: string };

// 布局负责面板切换和路由跳转，弹窗通过回调提交操作。
export interface DialogProps {
  panel: Panel;
  workspace: Workspace;
  open: (panel: Panel) => void; // 直接替换当前面板，不叠加弹窗
  close: () => void;
  history: (filter: RunFilter) => void; // 关闭弹窗并按给定条件进入运行记录
  settings: (name: string, source: Source) => void; // 用户提交后才切换数据源
}

// 只展示当前数据源下最近的失败记录。
export interface AlertsProps extends Pick<DialogProps, 'open' | 'close'> {
  alerts: RunRow[];
}

// 全局搜索只匹配已加载的智能体和任务名称。
export interface SearchProps extends Pick<DialogProps, 'open' | 'close'> {
  data: DashboardData;
}

// 智能体详情根据当前数据源决定是否显示创建入口。
export interface AgentDetailProps extends Pick<DialogProps, 'open' | 'close' | 'history'> {
  data: DashboardData;
  agent: Agent;
  isDemo: boolean;
}

// 运行明细即使失去原任务或智能体，也能展示单次运行的时间和状态。
export interface RunDetailProps extends Pick<DialogProps, 'open' | 'close'> {
  run: RunRow;
}

// 任务详情的收藏、状态和模拟执行都使用当前空间的操作。
export interface TaskDetailProps extends Pick<DialogProps, 'workspace' | 'open' | 'close' | 'history'> {
  task: Schedule;
}

// 新建任务优先选中指定成员，编辑时沿用任务原来的执行人。
export interface TaskEditorProps extends Pick<DialogProps, 'close'> {
  agents: Agent[];
  task?: Schedule;
  agentId?: string;
  save: (task: Schedule) => void; // 完成表单校验后保存到演示空间
}

// 设置弹窗打开时使用当前显示名和数据源填充表单。
export interface SettingsProps extends Pick<DialogProps, 'settings' | 'close'> {
  username: string;
  source: Source;
}

// 数据源选项由 ProForm 提供当前值和更新回调。
export interface SourcePickerProps {
  value?: Source;
  onChange?: (source: Source) => void;
}
