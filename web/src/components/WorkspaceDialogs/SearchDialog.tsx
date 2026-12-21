import React, { useState } from 'react';
import { ChevronRight, Search } from 'lucide-react';

import styles from './index.less';
import type { DialogProps } from './types';
import { Avatar, Empty, Modal } from '@/components';
import type { Agent, DashboardData, Schedule } from '@/types/Dashboard';

interface SearchProps extends Pick<DialogProps, 'open' | 'close'> {
  data: DashboardData;
}

// 全局搜索
const SearchDialog: React.FC<SearchProps> = ({ data, open, close }) => {
  const [query, setQuery] = useState('');

  const { agents, schedules } = data;
  const keyword = query.trim().toLowerCase();
  const results = [...agents, ...schedules].filter(item => item.name.toLowerCase().includes(keyword));

  const showResult = (item: Agent | Schedule): void => {
    open('engine' in item ? { type: 'agent', agent: item } : { type: 'task', task: item });
  };

  const selectFirst = (event: React.KeyboardEvent<HTMLInputElement>): void => {
    // 中文输入法选词时也可能发送 Enter，此时不跳转到搜索结果。
    if (event.key !== 'Enter' || event.nativeEvent.isComposing || event.keyCode === 229) return;
    event.preventDefault();
    if (results[0]) showResult(results[0]);
  };

  return (
    <Modal title="全局搜索" close={close}>
      <label className="search-field">
        <Search size={18} />
        <input data-focus aria-label="搜索智能体、任务" placeholder="搜索智能体、任务…" value={query}
          onChange={e => setQuery(e.target.value)} onKeyDown={selectFirst} />
      </label>
      <div className={styles.options}>
        {results.map(item => {
          const isAgent = 'engine' in item;
          const owner = isAgent ? item.id : item.agentId;
          const category = isAgent ? '智能体' : '定时任务';
          return (
            <button key={category + item.id} onClick={() => showResult(item)}>
              <Avatar index={agents.findIndex(agent => agent.id === owner)} />
              <strong>{item.name}</strong><small>{category}</small><ChevronRight size={16} />
            </button>
          );
        })}
        {!results.length && <Empty>没有匹配的智能体或任务</Empty>}
      </div>
    </Modal>
  );
};

export { SearchDialog };
