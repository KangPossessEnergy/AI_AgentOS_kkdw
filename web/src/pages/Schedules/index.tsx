import { useLocation } from 'umi';
import React, { useState } from 'react';
import { ChevronRight, Clock3, Search, Star } from 'lucide-react';

import styles from './index.less';
import { statusNames } from '@/utils/dashboard';
import { useWorkspace } from '@/hooks/use-workspace';
import { FAVORITES_PATH } from '../../../config/routes';
import { Avatar, Empty, Favorite, Select, Status } from '@/components';

// 定时任务与收藏共用任务筛选和详情
const Schedules: React.FC = () => {
  const [query, setQuery] = useState('');
  const [status, setStatus] = useState('');
  const { pathname } = useLocation();
  const { workspace: { data, saved, toggle }, openTask: open } = useWorkspace();

  const favorites = pathname === FAVORITES_PATH;
  const tasks = data.schedules.filter(task => (!favorites || saved.includes(task.id)) &&
    task.name.toLowerCase().includes(query.trim().toLowerCase()) && (!status || task.status === status));
  return (
    <section className={`panel list-panel ${styles.taskList}`}>
      <header className="section-head">
        <h2>{favorites ? '我的收藏' : '定时任务'} <small>{tasks.length}</small></h2>
        <div className={styles.taskTools}>
          <label className="search-field"><Search size={16} />
            <input placeholder="搜索任务" aria-label="搜索任务" value={query} onChange={e => setQuery(e.target.value)} />
          </label>
          <Select aria-label="任务状态" value={status} onChange={e => setStatus(e.target.value)}>
            <option value="">全部状态</option>
            {(['active', 'paused', 'completed'] as const).map(key =>
              <option value={key} key={key}>{statusNames[key]}</option>)}
          </Select>
        </div>
      </header>
      {tasks.map(task => {
        const index = data.agents.findIndex(a => a.id === task.agentId);
        return (
          <div className={styles.taskItem} key={task.id}>
            <Favorite saved={saved.includes(task.id)} toggle={() => toggle(task.id)} />
            <button onClick={() => open(task)}>
              <strong>{task.name}</strong>
              <span className="agent-name"><Avatar index={index} size={26} />{data.agents[index]?.name ?? '未关联'}</span>
              <span className={styles.rule}><Clock3 size={14} />{task.rule}</span>
              <Status value={task.status} />
              <ChevronRight size={17} />
            </button>
          </div>
        );
      })}
      {!tasks.length && (favorites && !saved.length
        ? <Empty><span>点击任务旁的 <Star size={15} /> 即可收藏</span></Empty>
        : <Empty>暂无符合条件的任务</Empty>)}
    </section>
  );
};

export { Schedules };
export default Schedules;
