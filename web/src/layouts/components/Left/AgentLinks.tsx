/**
 * 侧栏智能体列表。
 * @author Codex
 * @date 2026-12-21
 */
import React, { useState } from 'react';
import { ChevronDown } from 'lucide-react';

import styles from '../../index.less';
import { Avatar } from '@/components';
import type { AgentLinksProps } from './types';

/**
 * 按团队顺序展示头像和忙闲状态，点击成员打开智能体详情。
 *
 * @param props - 当前数据源的团队、运行中成员和详情入口。
 * @returns 可展开或收起的智能体列表。
 */
const AgentLinks: React.FC<AgentLinksProps> = ({ context }) => {
  const [teamOpen, setTeamOpen] = useState(true); // 初次进入时展开团队，切换页面保留当前选择

  const { workspace: { data }, running, openAgent } = context;

  return (
    <div className={styles.agentLinks}>
      <button type="button" className={styles.sideHeading} aria-expanded={teamOpen} onClick={() => setTeamOpen(!teamOpen)}>
        智能体团队<ChevronDown size={14} />
      </button>
      {teamOpen && data.agents.map((agent, index) => {
        const busy = running.has(agent.id);
        return (
          <button type="button" className={styles.agentLink} key={agent.id} aria-haspopup="dialog"
            aria-label={agent.name} title={agent.name} onClick={() => openAgent(agent)}>
            <Avatar index={index} size={30} />
            <span>{agent.name}</span>
            <i className={busy ? styles.busy : undefined} title={busy ? '运行中' : '空闲'} />
          </button>
        );
      })}
    </div>
  );
};

export default AgentLinks;
