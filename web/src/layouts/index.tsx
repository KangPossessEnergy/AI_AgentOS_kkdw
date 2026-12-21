/**
 * Agent OS 工作空间布局。
 * @author Codex
 * @date 2026-12-21
 */
import React, { lazy, Suspense } from 'react';

import Loading from '@/loading';
import styles from './index.less';
import Left from './components/Left';
import Right from './components/Right';
import Header from './components/Header';
import { useSidebar } from './hooks/use-sidebar';
import { useWorkspaceNavigation } from './hooks/use-workspace-navigation';

// 首次打开弹窗时才加载详情和表单入口。
const Dialogs = lazy(() => import('@/components/WorkspaceDialogs'));

/**
 * 在业务页面之间保留侧栏和工作区数据，根据当前操作显示弹窗。
 *
 * @returns 带导航、操作栏和路由内容的工作空间。
 */
const GlobalLayout: React.FC = () => {
  const sidebar = useSidebar();
  const { title, context, open, openSettings, dialog } = useWorkspaceNavigation(sidebar.closeMenu);

  const { collapsed, mobileOpen, closeMenu, showMenu, toggle } = sidebar;
  const classes = [styles.shell, collapsed && styles.collapsed, mobileOpen && styles.mobileOpen].filter(Boolean).join(' ');
  return (
    <div className={classes}>
      {mobileOpen && <button type="button" className={styles.backdrop} onClick={closeMenu} aria-label="关闭导航菜单" />}
      <Left context={context} closeRef={sidebar.closeRef} closeMenu={closeMenu} openSettings={openSettings} />
      <main className={styles.main} ref={sidebar.mainRef}>
        <Header title={title} workspace={context.workspace} collapsed={collapsed} open={open}
          triggerRef={sidebar.triggerRef} toggle={toggle} showMenu={showMenu} />
        <Right context={context} openSettings={openSettings} />
      </main>
      {dialog && (
        <Suspense fallback={<Loading />}>
          <Dialogs key={dialog.panel.type} {...dialog} />
        </Suspense>
      )}
    </div>
  );
};

export default GlobalLayout;
