import React, { useState } from 'react';
import { useLocation, useNavigate } from 'umi';
import {
  Bot, CalendarClock, ChevronDown, ChevronsUpDown, History,
  LayoutDashboard, Settings2, Star, X,
} from 'lucide-react';

import styles from '../../index.less';
import { Avatar } from '@/components';
import { menuData } from '../../../../config/routes';
import type { WorkspaceContext } from '@/hooks/use-workspace';

const icons = { home: LayoutDashboard, agents: Bot, tasks: CalendarClock, history: History, saved: Star };

interface LeftProps {
  context: WorkspaceContext;
  closeMenu: () => void;
  openSettings: () => void;
}

// 工作空间导航与智能体快捷入口
const Left: React.FC<LeftProps> = ({ context, closeMenu, openSettings }) => {
  const [teamOpen, setTeamOpen] = useState(true);
  const navigate = useNavigate();
  const { pathname } = useLocation();
  const { workspace: { username, isDemo, data }, running, openAgent } = context;

  return (
    <aside className={styles.sidebar}>
      <div className={styles.brand}>
        <img src="/agent.svg" alt="" width="38" height="38" /><strong>Agent OS</strong>
        <button className={`icon-button ${styles.mobileOnly}`} onClick={closeMenu} aria-label="关闭导航"><X size={18} /></button>
      </div>
      <div className={styles.sideScroll}>
        <nav aria-label="工作空间">
          {menuData.map(({ path, label, icon }) => {
            const Icon = icons[icon];
            return (
              <button key={path} className={styles.navItem} title={label} aria-label={label}
                aria-current={pathname === path ? 'page' : undefined}
                onClick={() => { closeMenu(); navigate(path); }}>
                <Icon size={19} /><span>{label}</span>
              </button>
            );
          })}
        </nav>
        <div className={styles.agentLinks}>
          <button className={styles.sideHeading} aria-expanded={teamOpen} onClick={() => setTeamOpen(!teamOpen)}>
            智能体团队<ChevronDown size={14} />
          </button>
          {teamOpen && data.agents.map((agent, i) => (
            <button className={styles.agentLink} key={agent.id} aria-label={agent.name} title={agent.name} onClick={() => openAgent(agent)}>
              <Avatar index={i} size={30} />
              <span>{agent.name}</span>
              <i className={running.has(agent.id) ? styles.busy : undefined} title={running.has(agent.id) ? '运行中' : '空闲'} />
            </button>
          ))}
        </div>
      </div>
      <button className={`${styles.navItem} ${styles.preferences}`} title="偏好设置" aria-label="偏好设置" onClick={openSettings}>
        <Settings2 size={19} /><span>偏好设置</span>
      </button>
      <button className={styles.profile} title="切换数据来源" aria-label="切换数据来源" onClick={openSettings}>
        <b>{Array.from(username).slice(0, 2).join('').toUpperCase()}</b>
        <span><strong>{username} 的空间</strong><small>{isDemo ? '演示数据' : '本地数据 · 只读'}</small></span>
        <ChevronsUpDown size={16} />
      </button>
    </aside>
  );
};

export { Left };
