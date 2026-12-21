/**
 * 智能体详情和关联任务入口。
 * @author Codex
 * @date 2026-12-21
 */
import React from 'react';
import { ChevronRight } from 'lucide-react';

import styles from './index.less';
import type { AgentDetailProps } from './types';
import { Avatar, Empty, Modal, Status } from '@/components';

/**
 * 列出当前成员的计划，允许按成员查看运行记录，演示空间还可为该成员新建任务。
 *
 * @param props - 选中的智能体、任务列表、数据来源和面板跳转操作。
 * @returns 智能体摘要、关联任务和可用操作。
 */
const AgentDetail: React.FC<AgentDetailProps> = ({ data, agent, isDemo, open, close, history }) => {
  const tasks = data.schedules.filter(task => task.agentId === agent.id);
  const index = data.agents.findIndex(item => item.id === agent.id);

  return (
    <Modal title="智能体详情" close={close}>
      <div className="agent-summary">
        <Avatar index={index} size={52} />
        <div><h2>{agent.name}</h2><span>{agent.engine}</span></div>
      </div>
      <h3>定时任务 · {tasks.length}</h3>
      <div className={styles.options}>
        {tasks.map(task => (
          <button type="button" key={task.id} onClick={() => open({ type: 'task', task })}>
            <strong>{task.name}</strong><Status value={task.status} /><ChevronRight size={16} />
          </button>
        ))}
        {!tasks.length && <Empty>暂无定时任务</Empty>}
      </div>
      <footer className="actions">
        {isDemo && (
          <button type="button" className="secondary" onClick={() => open({ type: 'editor', agentId: agent.id })}>新建任务</button>
        )}
        <button type="button" className="primary" onClick={() => history({ agentId: agent.id })}>查看运行记录</button>
      </footer>
    </Modal>
  );
};

export default AgentDetail;
