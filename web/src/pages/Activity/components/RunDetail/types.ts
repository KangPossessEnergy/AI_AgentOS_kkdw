/**
 * 消息、执行过程与最终回复共用的详情参数。
 * @author Codex
 * @date 2026-12-21
 */
import type { ActivityRun, ActivityStep, ActivityFile } from '@/types/Activity';

// 中断同步后保留上次记录，不继续推算任务执行时间。
export interface RunDetailProps {
  run: ActivityRun;
  live: boolean;
}

// 命令与回复只复制展示内容，按钮文案和可访问名称由调用方提供。
export interface CopyProps {
  label: string;
  content: string;
}

// 同一条工具记录在执行完成后原位更新退出码或结果。
export interface OperationProps {
  step: ActivityStep;
}

// 默认展开最近一次可见补丁，手动操作后优先保留用户选择。
export interface FilePatchProps extends OperationProps {
  file: ActivityFile;
  latest: boolean;
}

// 初始按执行顺序展示全部操作，可以单独查看命令或文件。
export type Scope = 'all' | 'commands' | 'files';

// 操作数量按类型统计，切换类别时恢复已收起的面板。
export interface ToolbarProps {
  scope: Scope;
  commands: number;
  count: number; // 不重复的文件路径数量
  expanded: boolean;
  toggle: () => void;
  show: (scope: Scope) => void;
}
