/**
 * 侧栏的页面导航、团队和个人空间入口。
 * @author Codex
 * @date 2026-12-21
 */
import React from 'react';
import { useLocation, useNavigate } from 'umi';
import { Bot, CalendarClock, ChevronsUpDown, History, LayoutDashboard, Settings2, Star, X } from 'lucide-react';

import AgentLinks from './AgentLinks';
import styles from '../../index.less';
import type { LeftProps } from './types';
import { menuData } from '../../../../config/routes';

const ICONS = { home: LayoutDashboard, agents: Bot, tasks: CalendarClock, history: History, saved: Star };

/**
 * 以路由配置为准展示工作空间入口，切换页面时关闭手机菜单。
 *
 * @param props - 当前工作区、菜单关闭操作与设置入口。
 * @returns 主导航、团队快捷入口和当前空间信息。
 */
const Left: React.FC<LeftProps> = ({ context, closeRef, closeMenu, openSettings }) => {
  const navigate = useNavigate();
  const { pathname } = useLocation();
  const { username, isDemo } = context.workspace;

  // 即使点击当前页面，手机菜单也需要收起。
  const visit = (path: string): void => {
    closeMenu();
    navigate(path);
  };

  return (
    <aside className={styles.sidebar} id="workspace-sidebar">
      <div className={styles.brand}>
        <img src="/agent.svg" alt="" width="38" height="38" /><strong>Agent OS</strong>
        <button type="button" className={`icon-button ${styles.mobileOnly}`} ref={closeRef}
          onClick={closeMenu} aria-label="关闭导航"><X size={18} /></button>
      </div>
      <div className={styles.sideScroll}>
        <nav aria-label="工作空间">
          {menuData.map(({ path, label, icon }) => {
            const Icon = ICONS[icon];
            return (
              <button type="button" key={path} className={styles.navItem} title={label} aria-label={label}
                aria-current={pathname === path ? 'page' : undefined} onClick={() => visit(path)}>
                <Icon size={19} /><span>{label}</span>
              </button>
            );
          })}
        </nav>
        <AgentLinks context={context} />
      </div>
      <button type="button" className={`${styles.navItem} ${styles.preferences}`} title="偏好设置"
        aria-haspopup="dialog" aria-label="偏好设置" onClick={openSettings}>
        <Settings2 size={19} /><span>偏好设置</span>
      </button>
      <button type="button" className={styles.profile} title="切换数据来源" aria-haspopup="dialog"
        aria-label="切换数据来源" onClick={openSettings}>
        <b>{Array.from(username).slice(0, 2).join('').toUpperCase()}</b>
        <span><strong>{username} 的空间</strong><small>{isDemo ? '演示数据' : '本地数据 · 只读'}</small></span>
        <ChevronsUpDown size={16} />
      </button>
    </aside>
  );
};

export default Left;
