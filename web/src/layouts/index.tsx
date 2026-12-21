import { useLocation, useNavigate } from 'umi';
import React, { lazy, Suspense, useEffect, useRef, useState } from 'react';

import Loading from '@/loading';
import styles from './index.less';
import { Left } from './components/Left';
import { Right } from './components/Right';
import { Header } from './components/Header';
import { useDashboard } from '@/hooks/use-dashboard';
import { historyQuery } from '@/utils/history-query';
import type { Panel } from '@/components/WorkspaceDialogs';
import type { WorkspaceContext } from '@/hooks/use-workspace';
import { DEFAULT_PAGE_PATH, HISTORY_PATH, menuData } from '../../config/routes';

const Dialogs = lazy(() => import('@/components/WorkspaceDialogs'));

// 工作空间布局，只在此处创建数据源和弹窗状态。
const GlobalLayout: React.FC = () => {
  const [collapsed, setCollapsed] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);
  const [panel, setPanel] = useState<Panel | null>(null);
  const main = useRef<HTMLElement>(null);
  const navigate = useNavigate();
  const { pathname } = useLocation();
  const workspace = useDashboard();
  const title = menuData.find(item => item.path === pathname)?.label ?? '工作台';

  useEffect(() => {
    document.title = title + ' · Agent OS';
    window.scrollTo(0, 0);
    setMobileOpen(false);
    setPanel(null);
  }, [title]);

  useEffect(() => {
    main.current?.toggleAttribute('inert', mobileOpen);
  }, [mobileOpen]);

  useEffect(() => {
    const desktop = window.matchMedia('(min-width: 901px)');
    const closeMenu = (): void => setMobileOpen(false);
    const handle = (e: KeyboardEvent): void => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        closeMenu();
        setPanel({ type: 'search' });
      }
      if (e.key === 'Escape') closeMenu();
    };
    desktop.addEventListener('change', closeMenu);
    window.addEventListener('keydown', handle);
    return () => {
      desktop.removeEventListener('change', closeMenu);
      window.removeEventListener('keydown', handle);
    };
  }, []);

  const open = (next: Panel): void => {
    setMobileOpen(false);
    setPanel(next);
  };
  const openSettings = (): void => open({ type: 'settings' });
  const context: WorkspaceContext = {
    workspace,
    running: new Set(workspace.rows.flatMap(r => r.status === 'running' && r.agent ? [r.agent.id] : [])),
    openAgent: agent => open({ type: 'agent', agent }),
    openTask: task => open({ type: 'task', task }),
    openRun: run => open({ type: 'run', run }),
    showRuns: filter => {
      setPanel(null);
      navigate({ pathname: HISTORY_PATH, search: historyQuery(filter).toString() });
    },
  };

  const classes = [styles.shell, collapsed && styles.collapsed, mobileOpen && styles.mobileOpen].filter(Boolean).join(' ');
  return (
    <div className={classes}>
      {mobileOpen && <button className={styles.backdrop} onClick={() => setMobileOpen(false)} aria-label="关闭导航菜单" />}
      <Left context={context} closeMenu={() => setMobileOpen(false)} openSettings={openSettings} />
      <main className={styles.main} ref={main}>
        <Header title={title} workspace={workspace} collapsed={collapsed} open={open}
          toggle={() => setCollapsed(v => !v)} showMenu={() => setMobileOpen(true)} />
        <Right context={context} openSettings={openSettings} />
      </main>
      {panel && (
        <Suspense fallback={<Loading />}>
          <Dialogs key={panel.type} workspace={workspace} panel={panel} open={open}
            close={() => setPanel(null)} history={context.showRuns} settings={(name, source) => {
              workspace.setUsername(name);
              if (workspace.source !== source) {
                workspace.setSource(source);
                navigate(DEFAULT_PAGE_PATH);
              }
              setPanel(null);
            }} />
        </Suspense>
      )}
    </div>
  );
};

export { GlobalLayout };
export default GlobalLayout;
