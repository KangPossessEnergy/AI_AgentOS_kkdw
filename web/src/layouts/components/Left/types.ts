/**
 * 侧栏和智能体快捷入口所需的工作区数据。
 * @author Codex
 * @date 2026-12-21
 */
import type { RefObject } from 'react';

import type { WorkspaceContext } from '@/hooks/use-workspace';

/** 导航列表和个人空间使用同一个设置入口。 */
export interface LeftProps {
  context: WorkspaceContext;
  closeRef: RefObject<HTMLButtonElement>; // 菜单展开时接收焦点
  closeMenu: () => void;
  openSettings: () => void;
}

/** 快捷入口展示当前数据源的全部智能体，按运行中的记录标注忙闲状态。 */
export interface AgentLinksProps {
  context: WorkspaceContext;
}
