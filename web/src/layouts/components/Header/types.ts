/**
 * 顶栏的路由标题、工作区快照和交互入口。
 * @author Codex
 * @date 2026-12-21
 */
import type { RefObject } from 'react';

import type { Workspace } from '@/hooks/use-dashboard';
import type { Panel } from '@/components/WorkspaceDialogs';

/** 桌面收窄和手机展开分别使用独立的操作。 */
export interface HeaderProps {
  title: string;
  collapsed: boolean;
  workspace: Workspace;
  triggerRef: RefObject<HTMLButtonElement>; // 手机菜单关闭后的返回焦点
  open: (panel: Panel) => void;
  toggle: () => void; // 在桌面切换完整侧栏和图标栏
  showMenu: () => void;
}
