/**
 * 工作空间页头和常用操作。
 * @author Codex
 * @date 2026-12-21
 */
import React from 'react';
import { useLocation } from 'umi';
import { Bell, Menu, PanelLeft, Plus, RefreshCw, Search } from 'lucide-react';

import styles from '../../index.less';
import type { HeaderProps } from './types';
import { hasWorkspaceActions } from '../../../../config/routes';

// 搜索、通知与主操作共用的工作空间数据。
type ActionProps = Pick<HeaderProps, 'workspace' | 'open'>;

/**
 * 按数据源提供主要操作。真实数据只允许刷新，演示数据允许创建任务。
 * @param props - 工作空间快照与任务编辑入口。
 * @returns 当前来源的操作按钮。
 */
const PrimaryAction: React.FC<ActionProps> = ({ workspace, open }) =>
  workspace.isDemo ? (
    <button type="button" className="primary" aria-haspopup="dialog" onClick={() => open({ type: 'editor' })}>
      <Plus size={18} />
      新建任务
    </button>
  ) : (
    <button type="button" className="primary" disabled={workspace.loading} onClick={workspace.refresh}>
      <RefreshCw size={16} />
      刷新数据
    </button>
  );

/**
 * 常规页面可以搜索当前工作空间、查看通知和使用任务入口。
 * @param props - 当前数据源和工作空间弹窗入口。
 * @returns 搜索、通知与主要操作。
 */
const WorkspaceActions: React.FC<ActionProps> = ({ workspace, open }) => {
  // 查看通知即标记为已读，不改变原有的失败记录。
  const showAlerts = (): void => {
    workspace.markRead();
    open({ type: 'alerts' });
  };

  return (
    <>
      <button
        type="button"
        className={`search-field ${styles.searchTrigger}`}
        onClick={() => open({ type: 'search' })}
        aria-haspopup="dialog"
        aria-keyshortcuts="Control+k Meta+k"
        aria-label="全局搜索"
      >
        <Search size={17} />
        <span>搜索智能体、任务…</span>
        <kbd>⌘ K</kbd>
      </button>
      <button
        type="button"
        className={`icon-button ${styles.notify}`}
        aria-label="运行通知"
        aria-haspopup="dialog"
        onClick={showAlerts}
      >
        <Bell size={20} />
        {workspace.unread && <i />}
      </button>
      <PrimaryAction workspace={workspace} open={open} />
    </>
  );
};

/**
 * 飞书实况和 Bot 配置的顶栏只保留导航与标题。
 * @param props - 菜单开关、数据来源和弹窗入口。
 * @returns 顶栏和适合当前屏宽的导航控件。
 */
const Header: React.FC<HeaderProps> = (props) => {
  const { pathname } = useLocation();
  const { title, collapsed, workspace, open, toggle, showMenu, triggerRef } = props;
  return (
    <header className={styles.topbar}>
      <button
        type="button"
        className={`icon-button ${styles.desktopOnly}`}
        aria-label={collapsed ? '展开侧栏' : '收起侧栏'}
        aria-expanded={!collapsed}
        aria-controls="workspace-sidebar"
        onClick={toggle}
      >
        <PanelLeft size={19} />
      </button>
      <button
        type="button"
        className={`icon-button ${styles.mobileOnly}`}
        aria-label="打开导航"
        ref={triggerRef}
        aria-controls="workspace-sidebar"
        onClick={showMenu}
      >
        <Menu size={21} />
      </button>
      <h2>{title}</h2>
      {hasWorkspaceActions(pathname) && <WorkspaceActions workspace={workspace} open={open} />}
    </header>
  );
};

export default Header;
