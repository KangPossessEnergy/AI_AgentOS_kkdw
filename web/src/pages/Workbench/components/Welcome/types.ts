/**
 * 欢迎区仅依赖看板日期、称呼和当前运行情况。
 * @author Codex
 * @date 2026-12-21
 */
import type { Workspace } from '@/hooks/use-dashboard';

// 仅传入日期选择需要的字段，组件不负责查询数据。
export interface WelcomeProps {
  workspace: Pick<Workspace, 'now' | 'username' | 'date' | 'dates' | 'setSelected' | 'reviewing'>;
  active: number; // 按智能体去重的运行中数量，不随回顾日期变化
}
