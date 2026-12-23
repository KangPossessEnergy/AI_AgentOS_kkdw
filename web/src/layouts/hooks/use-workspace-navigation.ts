/**
 * 统一处理工作区路由与弹窗之间的跳转。
 * @author Codex
 * @date 2026-12-21
 */
import { useLocation, useNavigate } from 'umi';
import { useCallback, useEffect, useMemo, useState } from 'react';

import type { RunRow } from '@/types/Dashboard';
import { useDashboard } from '@/hooks/use-dashboard';
import { historyQuery } from '@/utils/history-query';
import type { WorkspaceContext } from '@/hooks/use-workspace';
import type { DialogProps, Panel } from '@/components/WorkspaceDialogs/types';
import {
  ACTIVITY_PATH,
  DEFAULT_PAGE_PATH,
  HISTORY_PATH,
  hasWorkspaceActions,
  menuData,
} from '../../../config/routes';

/** 布局只负责安放菜单、页面和浮层，三者共享同一份工作区数据。 */
interface WorkspaceNavigation {
  title: string;
  context: WorkspaceContext;
  open: DialogProps['open'];
  openSettings: () => void;
  dialog: DialogProps | null; // 关闭后卸载面板并丢弃未提交的表单
}

/**
 * 在工作区内启用搜索快捷键，并允许退出手机菜单。
 *
 * @param open - 打开搜索时会收起菜单。
 * @param closeMenu - 关闭手机菜单，弹窗的 Esc 交给原生对话框处理。
 */
const useShortcuts = (open: DialogProps['open'], closeMenu: () => void): void => {
  const { pathname } = useLocation();
  // 快捷键跨页面生效，离开布局或回调更新后移除旧监听，避免一次按键触发多次。
  useEffect(() => {
    // 输入法选词期间保留浏览器自身的键盘行为。
    const handle = (event: KeyboardEvent): void => {
      if (event.isComposing || event.keyCode === 229) return;
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === 'k') {
        if (!hasWorkspaceActions(pathname)) return;
        event.preventDefault();
        open({ type: 'search' });
      }
      if (event.key === 'Escape') closeMenu();
    };

    window.addEventListener('keydown', handle);
    return () => window.removeEventListener('keydown', handle);
  }, [open, closeMenu, pathname]);
};

/**
 * 侧栏和工作台按智能体去重，同一人并行执行多条任务也只计一次。
 *
 * @param rows - 当前数据源中已关联任务和智能体的运行记录。
 * @returns 正在运行的智能体标识，已失去关联的记录不计入。
 */
const useRunningAgents = (rows: RunRow[]): Set<string> =>
  useMemo(
    () => new Set(rows.flatMap((row) => (row.status === 'running' && row.agent ? [row.agent.id] : []))),
    [rows],
  );

/** 切换页面时重置浮层，保留同一路由下的筛选和详情定位。 */
const usePageReset = (
  title: string,
  pathname: string,
  closeMenu: () => void,
  setPanel: (panel: null) => void,
): void => {
  // 切换业务页时复位滚动位置并收起浮层，同页筛选和翻页保留当前位置。
  useEffect(() => {
    document.title = title + ' · Agent OS';
    window.scrollTo(0, 0);
    closeMenu();
    setPanel(null);
  }, [title, pathname, closeMenu, setPanel]);
};

/**
 * 从运行列表或通知打开飞书记录时通过本地 UUID 定位，避免将消息正文写入地址。
 * @param closeMenu - 先关闭手机侧栏，恢复内容区交互。
 * @param setPanel - 定时任务仍使用原有的详情弹窗。
 * @returns 供侧栏、页面与弹窗复用的打开方法。
 */
const usePanelEntry = (
  closeMenu: () => void,
  setPanel: (panel: Panel | null) => void,
): DialogProps['open'] => {
  const navigate = useNavigate();
  // 先收起手机菜单，避免弹窗关闭后焦点落回已隐藏的菜单项。
  const open = useCallback(
    (next: Panel): void => {
      closeMenu();
      if (next.type === 'run' && next.run.activityId) {
        setPanel(null);
        navigate({
          pathname: ACTIVITY_PATH,
          search: new URLSearchParams({ run: next.run.activityId }).toString(),
        });
        return;
      }
      setPanel(next);
    },
    [closeMenu, navigate],
  );

  return open;
};

/**
 * 从工作区生成侧栏、业务页面和弹窗共用的操作。
 *
 * @param closeMenu - 页面切换或打开弹窗前收起手机菜单。
 * @returns 当前页标题、路由上下文和待展示的弹窗参数。
 */
export const useWorkspaceNavigation = (closeMenu: () => void): WorkspaceNavigation => {
  const [panel, setPanel] = useState<Panel | null>(null); // 同一时刻只展示一个弹窗
  const navigate = useNavigate();
  const { pathname } = useLocation();

  const open = usePanelEntry(closeMenu, setPanel);
  const workspace = useDashboard(pathname === ACTIVITY_PATH);
  const running = useRunningAgents(workspace.rows);
  useShortcuts(open, closeMenu);
  const title = menuData.find((item) => item.path === pathname)?.label ?? '工作台';

  usePageReset(title, pathname, closeMenu, setPanel);

  // 关闭弹窗不回退路由，防止把用户带离当前列表。
  const close = (): void => setPanel(null);
  // 切换数据源后回到工作台，避免沿用上一数据源的任务筛选条件。
  const settings: DialogProps['settings'] = (name, source): void => {
    workspace.setUsername(name);
    if (workspace.source !== source) {
      workspace.setSource(source);
      navigate(DEFAULT_PAGE_PATH);
    }
    close();
  };
  // 把筛选写入 URL，便于刷新页面和浏览器前进、后退时恢复。
  const showRuns: WorkspaceContext['showRuns'] = (filter): void => {
    close();
    navigate({ pathname: HISTORY_PATH, search: historyQuery(filter).toString() });
  };

  const context: WorkspaceContext = {
    workspace,
    running,
    showRuns,
    openAgent: (agent) => open({ type: 'agent', agent }),
    openTask: (task) => open({ type: 'task', task }),
    openRun: (run) => open({ type: 'run', run }),
  };
  const dialog = panel ? { workspace, panel, open, close, history: showRuns, settings } : null;
  return { title, context, open, openSettings: () => open({ type: 'settings' }), dialog };
};
