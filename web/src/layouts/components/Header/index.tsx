/**
 * 工作空间页头和常用操作。
 * @author Codex
 * @date 2026-12-21
 */
import React from 'react';
import { Bell, Menu, PanelLeft, Plus, RefreshCw, Search } from 'lucide-react';

import styles from '../../index.less';
import type { HeaderProps } from './types';

/**
 * 展示当前页面标题和通知，演示空间可新建任务，本地空间只提供刷新。
 *
 * @param props - 菜单开关、数据来源和弹窗入口。
 * @returns 顶栏和适合当前屏宽的导航控件。
 */
const Header: React.FC<HeaderProps> = ({ title, collapsed, workspace, open, toggle, showMenu, triggerRef }) => {
  // 查看通知即标记为已读，不改变原有的失败记录。
  const showAlerts = (): void => {
    workspace.markRead();
    open({ type: 'alerts' });
  };

  return (
    <header className={styles.topbar}>
      <button type="button" className={`icon-button ${styles.desktopOnly}`} aria-label={collapsed ? '展开侧栏' : '收起侧栏'}
        aria-expanded={!collapsed} aria-controls="workspace-sidebar" onClick={toggle}>
        <PanelLeft size={19} />
      </button>
      <button type="button" className={`icon-button ${styles.mobileOnly}`} aria-label="打开导航" ref={triggerRef}
        aria-controls="workspace-sidebar" onClick={showMenu}><Menu size={21} /></button>
      <h2>{title}</h2>
      <button type="button" className={`search-field ${styles.searchTrigger}`} onClick={() => open({ type: 'search' })}
        aria-haspopup="dialog" aria-keyshortcuts="Control+k Meta+k" aria-label="全局搜索">
        <Search size={17} /><span>搜索智能体、任务…</span><kbd>⌘ K</kbd>
      </button>
      <button type="button" className={`icon-button ${styles.notify}`} aria-label="运行通知" aria-haspopup="dialog" onClick={showAlerts}>
        <Bell size={20} />{workspace.unread && <i />}
      </button>
      {workspace.isDemo
        ? <button type="button" className="primary" aria-haspopup="dialog" onClick={() => open({ type: 'editor' })}>
          <Plus size={18} />新建任务
        </button>
        : <button type="button" className="primary" disabled={workspace.loading} onClick={workspace.refresh}>
          <RefreshCw size={16} />刷新数据
        </button>}
    </header>
  );
};

export default Header;
