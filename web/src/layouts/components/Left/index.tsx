/**
 * 侧栏的页面导航、团队和个人空间入口。
 * @author Codex
 * @date 2026-12-21
 */
import React from 'react';
import { useLocation, useNavigate } from 'umi';
import {
  Bot,
  CalendarClock,
  ChevronsUpDown,
  FileCog,
  History,
  LayoutDashboard,
  Radio,
  Settings2,
  Star,
  X,
} from 'lucide-react';

import AgentLinks from './AgentLinks';
import styles from '../../index.less';
import type { LeftProps } from './types';
import { ACTIVITY_PATH, BOT_CONFIG_PATH, menuData } from '../../../../config/routes';

const ICONS = {
  activity: Radio,
  home: LayoutDashboard,
  agents: Bot,
  botConfig: FileCog,
  tasks: CalendarClock,
  history: History,
  saved: Star,
};

// 导航的当前路由和菜单关闭动作。
interface NavigationProps {
  pathname: string;
  closeMenu: LeftProps['closeMenu'];
}

// 个人空间入口展示当前页面实际使用的来源。
interface ProfileProps {
  username: string;
  source: string;
  openSettings: LeftProps['openSettings'];
}

/**
 * 按配置显示菜单并标记当前页面。
 * @param props - 页面路径和关闭手机导航的操作。
 * @returns 桌面与手机共用的导航列表。
 */
const Navigation: React.FC<NavigationProps> = ({ pathname, closeMenu }) => {
  const navigate = useNavigate();
  // 即使点击当前页面，手机菜单也需要收起。
  const visit = (path: string): void => {
    closeMenu();
    navigate(path);
  };

  return (
    <nav aria-label="工作空间">
      {menuData.map(({ path, label, icon }) => {
        const Icon = ICONS[icon];
        return (
          <button
            type="button"
            key={path}
            className={styles.navItem}
            title={label}
            aria-label={label}
            aria-current={pathname === path ? 'page' : undefined}
            onClick={() => visit(path)}
          >
            <Icon size={19} />
            <span>{label}</span>
          </button>
        );
      })}
    </nav>
  );
};

/**
 * 两个设置入口共享同一个弹窗，收窄侧栏时保留名称和图标。
 * @param props - 显示名、当前数据来源及设置回调。
 * @returns 偏好设置与个人空间。
 */
const Profile: React.FC<ProfileProps> = ({ username, source, openSettings }) => (
  <>
    <button
      type="button"
      className={`${styles.navItem} ${styles.preferences}`}
      title="偏好设置"
      aria-haspopup="dialog"
      aria-label="偏好设置"
      onClick={openSettings}
    >
      <Settings2 size={19} />
      <span>偏好设置</span>
    </button>
    <button
      type="button"
      className={styles.profile}
      title="切换数据来源"
      aria-haspopup="dialog"
      aria-label="切换数据来源"
      onClick={openSettings}
    >
      <b>{Array.from(username).slice(0, 2).join('').toUpperCase()}</b>
      <span>
        <strong>{username} 的空间</strong>
        <small>{source}</small>
      </span>
      <ChevronsUpDown size={16} />
    </button>
  </>
);

/**
 * 飞书实况隐藏演示团队，Bot 配置只展示本地文件来源，不提供团队快捷入口。
 * @param props - 当前工作区、菜单关闭操作与设置入口。
 * @returns 主导航、团队快捷入口和当前空间信息。
 */
const Left: React.FC<LeftProps> = ({ context, closeRef, closeMenu, openSettings }) => {
  const { pathname } = useLocation();
  const isActivity = pathname === ACTIVITY_PATH;
  const isBotConfig = pathname === BOT_CONFIG_PATH;
  const { username, isDemo } = context.workspace;
  const workspaceSource = isDemo ? '演示数据' : '本地数据 · 只读';
  const source = isBotConfig ? '本地配置文件' : isActivity ? '本地实况 · 只读' : workspaceSource;
  const showTeam = !isBotConfig && (!isActivity || !isDemo);
  return (
    <aside className={styles.sidebar} id="workspace-sidebar">
      <div className={styles.brand}>
        <img src="/agent.svg" alt="" width="38" height="38" />
        <strong>Agent OS</strong>
        <button
          type="button"
          className={`icon-button ${styles.mobileOnly}`}
          ref={closeRef}
          onClick={closeMenu}
          aria-label="关闭导航"
        >
          <X size={18} />
        </button>
      </div>
      <div className={styles.sideScroll}>
        <Navigation pathname={pathname} closeMenu={closeMenu} />
        {showTeam && <AgentLinks context={context} />}
      </div>
      <Profile username={username} source={source} openSettings={openSettings} />
    </aside>
  );
};

export default Left;
