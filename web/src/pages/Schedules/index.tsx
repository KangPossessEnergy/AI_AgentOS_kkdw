/**
 * 定时任务和我的收藏共用一个页面，按路由决定是否只展示已收藏任务。
 * @author Codex
 * @date 2026-12-21
 */
import { useLocation } from 'umi';
import React, { useState } from 'react';
import { Search, Star } from 'lucide-react';

import styles from './index.less';
import { Empty, Select } from '@/components';
import TaskItem from './components/TaskItem';
import { statusNames } from '@/utils/dashboard';
import type { Schedule } from '@/types/Dashboard';
import { useWorkspace } from '@/hooks/use-workspace';
import { FAVORITES_PATH } from '../../../config/routes';

const TASK_STATUSES = ['active', 'paused', 'completed'] as const satisfies readonly Schedule['status'][];

/**
 * 以当前数据源的任务为基础，叠加收藏、名称和启用状态筛选。
 *
 * @returns 任务列表，首次进入空收藏时显示收藏入口的提示。
 */
const Schedules: React.FC = () => {
  const [query, setQuery] = useState(''); // 保留输入原文，匹配时再去掉首尾空格
  const [status, setStatus] = useState(''); // 空值代表全部任务状态
  const { pathname } = useLocation();
  const { workspace: { data, saved, toggle }, openTask } = useWorkspace();

  const favorites = pathname === FAVORITES_PATH;
  const keyword = query.trim().toLowerCase();
  const savedIds = new Set(saved);
  const tasks = data.schedules.filter(task =>
    (!favorites || savedIds.has(task.id)) &&
    task.name.toLowerCase().includes(keyword) &&
    (!status || task.status === status),
  );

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
            {TASK_STATUSES.map(key => <option value={key} key={key}>{statusNames[key]}</option>)}
          </Select>
        </div>
      </header>
      {tasks.map(task => (
        <TaskItem key={task.id} task={task} agents={data.agents} saved={savedIds.has(task.id)} toggle={toggle} open={openTask} />
      ))}
      {!tasks.length && (favorites && !saved.length
        ? <Empty><span>点击任务旁的 <Star size={15} /> 即可收藏</span></Empty>
        : <Empty>暂无符合条件的任务</Empty>)}
    </section>
  );
};

export default Schedules;
