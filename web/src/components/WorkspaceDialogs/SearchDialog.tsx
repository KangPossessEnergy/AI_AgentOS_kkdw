/**
 * 搜索当前工作区的智能体和任务。
 * @author Codex
 * @date 2026-12-21
 */
import React, { useState } from 'react';
import { ChevronRight, Search } from 'lucide-react';

import styles from './index.less';
import type { SearchProps } from './types';
import { Avatar, Empty, Modal } from '@/components';
import type { Agent, Schedule } from '@/types/Dashboard';

/**
 * 按名称在已加载的数据中搜索，点击或确认后切换到所选详情。
 *
 * @param props - 当前数据源和弹窗操作。
 * @returns 搜索输入、即时匹配列表和空状态。
 */
const SearchDialog: React.FC<SearchProps> = ({ data, open, close }) => {
  const [query, setQuery] = useState(''); // 留空时展示全部智能体和任务

  const { agents, schedules } = data;
  const keyword = query.trim().toLowerCase();
  const results = [...agents, ...schedules].filter(item => item.name.toLowerCase().includes(keyword));

  // 智能体有默认执行引擎，任务则通过 agentId 指向执行人。
  const showResult = (item: Agent | Schedule): void => {
    open('engine' in item ? { type: 'agent', agent: item } : { type: 'task', task: item });
  };

  // 确认首个结果后阻止默认回车行为，避免误触新弹窗里的关闭按钮。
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
            <button type="button" key={category + item.id} onClick={() => showResult(item)}>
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

export default SearchDialog;
