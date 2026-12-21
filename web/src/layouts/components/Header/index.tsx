import React from 'react';
import { Bell, Menu, PanelLeft, Plus, RefreshCw, Search } from 'lucide-react';

import styles from '../../index.less';
import type { Workspace } from '@/hooks/use-dashboard';
import type { Panel } from '@/components/WorkspaceDialogs';

interface HeaderProps {
  title: string;
  collapsed: boolean;
  workspace: Workspace;
  open: (panel: Panel) => void;
  toggle: () => void;
  showMenu: () => void;
}

// 顶栏按数据来源切换可用操作
const Header: React.FC<HeaderProps> = ({ title, collapsed, workspace, open, toggle, showMenu }) => (
  <header className={styles.topbar}>
    <button className={`icon-button ${styles.desktopOnly}`} aria-label={collapsed ? '展开侧栏' : '收起侧栏'} onClick={toggle}>
      <PanelLeft size={19} />
    </button>
    <button className={`icon-button ${styles.mobileOnly}`} aria-label="打开导航" onClick={showMenu}><Menu size={21} /></button>
    <h2>{title}</h2>
    <button className={`search-field ${styles.searchTrigger}`} onClick={() => open({ type: 'search' })} aria-label="全局搜索">
      <Search size={17} /><span>搜索智能体、任务…</span><kbd>⌘ K</kbd>
    </button>
    <button className={`icon-button ${styles.notify}`} aria-label="运行通知" onClick={() => { workspace.markRead(); open({ type: 'alerts' }); }}>
      <Bell size={20} />{workspace.unread && <i />}
    </button>
    {workspace.isDemo
      ? <button className="primary" onClick={() => open({ type: 'editor' })}><Plus size={18} />新建任务</button>
      : <button className="primary" disabled={workspace.loading} onClick={workspace.refresh}><RefreshCw size={16} />刷新数据</button>}
  </header>
);

export { Header };
