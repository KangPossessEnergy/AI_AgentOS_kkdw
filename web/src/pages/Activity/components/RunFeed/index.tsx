/**
 * 飞书消息列表、状态筛选和实时跟随开关。
 * @author Codex
 * @date 2026-12-21
 */
import { Switch } from 'antd';
import React, { useRef } from 'react';
import { ArrowUp } from 'lucide-react';

import Entry from './Entry';
import Filters from './Filters';
import styles from './index.less';
import { Empty } from '@/components';
import type { RunFeedProps } from './types';

/**
 * 每次新收到的消息排在列表顶部，固定记录时保留当前详情，并提供回到最新的入口。
 * @param props - 过滤后的列表和页面持有的筛选状态。
 * @returns 可单独滚动的消息列表和操作栏。
 */
const RunFeed: React.FC<RunFeedProps> = (props) => {
  const list = useRef<HTMLUListElement>(null); // 用户主动恢复跟随时才回到顶部
  const { rows, selected, pinned, newer, select, query, search, status, filter } = props;

  // 关闭跟随时固定当前消息，避免新推送覆盖正在阅读的回复。
  const toggle = (follow: boolean): void => {
    if (!follow && selected) return select(selected.id);
    props.follow();
    list.current?.scrollTo?.({ top: 0 });
  };

  return (
    <section className={`panel ${styles.feed}`} aria-label="飞书消息列表">
      <header className="section-head">
        <h2>
          消息记录<small>{rows.length}</small>
        </h2>
        <label>
          跟随最新
          <Switch
            aria-label="跟随最新"
            size="small"
            checked={!pinned}
            onChange={toggle}
            disabled={!selected}
          />
        </label>
      </header>
      <Filters query={query} search={search} status={status} filter={filter} />
      {newer > 0 && (
        <button className={styles.newer} onClick={() => toggle(true)} type="button">
          <ArrowUp size={14} />
          <span aria-live="polite">还有 {newer} 条较新消息</span>
        </button>
      )}
      <ul ref={list}>
        {rows.map((run) => (
          <Entry key={run.id} run={run} active={selected?.id === run.id} select={select} />
        ))}
      </ul>
      {!rows.length && <Empty>暂无匹配的消息</Empty>}
    </section>
  );
};

export default RunFeed;
