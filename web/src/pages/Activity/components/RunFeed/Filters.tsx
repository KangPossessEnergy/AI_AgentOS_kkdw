/**
 * 在当前飞书快照内筛选消息，不发送搜索词。
 * @author Codex
 * @date 2026-12-21
 */
import React from 'react';
import { Search } from 'lucide-react';

import styles from './index.less';
import { Select } from '@/components';
import type { FilterProps } from './types';
import { STATUS_LABELS } from '../../utils/activity';

/**
 * 按状态和关键词取交集，搜索词保留输入原文。
 * @param props - 当前条件和输入变化回调。
 * @returns 消息搜索框与运行状态选择器。
 */
const Filters: React.FC<FilterProps> = ({ query, search, status, filter }) => (
  <div className={styles.filters}>
    <label className="search-field">
      <Search size={15} />
      <input
        type="search"
        aria-label="搜索消息、步骤或回复"
        title="搜索消息、步骤、命令、文件路径、可见差异或回复"
        placeholder="消息、命令、文件…"
        value={query}
        onChange={(event) => search(event.target.value)}
      />
    </label>
    <Select aria-label="运行状态" value={status} onChange={(event) => filter(event.target.value)}>
      <option value="">全部状态</option>
      {Object.entries(STATUS_LABELS).map(([key, text]) => (
        <option key={key} value={key}>
          {text}
        </option>
      ))}
    </Select>
  </div>
);

export default Filters;
