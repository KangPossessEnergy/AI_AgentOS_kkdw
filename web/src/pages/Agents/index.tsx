import React from 'react';
import { ChevronRight } from 'lucide-react';

import styles from './index.less';
import { Avatar, Empty } from '@/components';
import { summarize } from '@/utils/dashboard';
import { useWorkspace } from '@/hooks/use-workspace';

// 智能体团队
const Agents: React.FC = () => {
  const { workspace: { data, rows }, openAgent: open } = useWorkspace();
  return (
    <section className={styles.team}>
      {data.agents.map((agent, i) => {
        const runs = rows.filter(row => row.agent?.id === agent.id);
        const stats = summarize(runs);
        const tasks = data.schedules.filter(task => task.agentId === agent.id);
        return (
          <button className={`panel ${styles.agentCard}`} key={agent.id} onClick={() => open(agent)}>
            <div className="agent-summary">
              <Avatar index={i} size={50} />
              <div><h2>{agent.name}</h2><span>{agent.engine}</span></div>
              <ChevronRight size={18} />
            </div>
            <div className={styles.miniStats}>
              <span>定时任务<b>{tasks.length}</b></span>
              <span>累计运行<b>{stats.total}</b></span>
              <span>成功率<b>{stats.success === null ? '—' : stats.success.toFixed(1) + '%'}</b></span>
            </div>
          </button>
        );
      })}
      {!data.agents.length && <Empty>暂无智能体</Empty>}
    </section>
  );
};

export { Agents };
export default Agents;
