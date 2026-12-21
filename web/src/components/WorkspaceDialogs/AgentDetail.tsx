import React from 'react';
import { ChevronRight } from 'lucide-react';

import styles from './index.less';
import type { DialogProps } from './types';
import { Avatar, Empty, Modal, Status } from '@/components';
import type { Agent, DashboardData } from '@/types/Dashboard';

interface AgentDetailProps extends Pick<DialogProps, 'open' | 'close' | 'history'> {
  data: DashboardData;
  agent: Agent;
  isDemo: boolean;
}

// 智能体详情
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
          <button key={task.id} onClick={() => open({ type: 'task', task })}>
            <strong>{task.name}</strong><Status value={task.status} /><ChevronRight size={16} />
          </button>
        ))}
        {!tasks.length && <Empty>暂无定时任务</Empty>}
      </div>
      <footer className="actions">
        {isDemo && (
          <button className="secondary" onClick={() => open({ type: 'editor', agentId: agent.id })}>新建任务</button>
        )}
        <button className="primary" onClick={() => history({ agentId: agent.id })}>查看运行记录</button>
      </footer>
    </Modal>
  );
};

export { AgentDetail };
