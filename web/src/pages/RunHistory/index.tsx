import React from 'react';
import { useSearchParams } from 'umi';
import { ChevronLeft, ChevronRight } from 'lucide-react';

import styles from './index.less';
import { Select } from '@/components';
import { RunTable } from '@/components/RunTable';
import type { RunFilter } from '@/types/Dashboard';
import { useWorkspace } from '@/hooks/use-workspace';
import { matchRun, statusNames } from '@/utils/dashboard';
import { historyQuery, readHistoryQuery } from '@/utils/history-query';

const pageSize = 10;

// 运行记录与筛选
const RunHistory: React.FC = () => {
  const [params, setParams] = useSearchParams();
  const { workspace: { data: { agents, schedules }, rows }, openRun: open } = useWorkspace();
  const { filter, page } = readHistoryQuery(params);
  const setPage = (index: number): void => setParams(historyQuery(filter, index));
  const update = (change: RunFilter): void => setParams(historyQuery({ ...filter, ...change }));
  const filtered = rows.filter(row => matchRun(row, filter));
  const pages = Math.max(1, Math.ceil(filtered.length / pageSize));
  const current = Math.min(pages - 1, page);
  return (
    <section className="panel list-panel">
      <header className="section-head"><h2>运行记录 <small>{filtered.length}</small></h2></header>
      <div className={styles.filters}>
        <Select aria-label="执行智能体" value={filter.agentId ?? ''} onChange={e => update({ agentId: e.target.value })}>
          <option value="">全部智能体</option>
          {agents.map(a => <option key={a.id} value={a.id}>{a.name}</option>)}
          <option value="unlinked:">未关联</option>
        </Select>
        <Select aria-label="任务名称" value={filter.scheduleId ?? ''} onChange={e => update({ scheduleId: e.target.value })}>
          <option value="">全部任务</option>
          {schedules.map(s => <option key={s.id} value={s.id}>{s.name}</option>)}
        </Select>
        <Select aria-label="运行状态" value={filter.status ?? ''}
          onChange={e => update({ status: (e.target.value || undefined) as RunFilter['status'] })}>
          <option value="">全部状态</option>
          {(['running', 'succeeded', 'failed', 'skipped', 'finished'] as const).map(key =>
            <option value={key} key={key}>{statusNames[key]}</option>)}
        </Select>
        <div className={styles.dateFilter}>
          <input type="date" aria-label="开始日期" value={filter.from ?? ''} max={filter.until}
            onChange={e => update({ from: e.target.value })} />
          <span>至</span>
          <input type="date" aria-label="结束日期" value={filter.until ?? ''} min={filter.from}
            onChange={e => update({ until: e.target.value })} />
        </div>
        <button className="link" onClick={() => { setParams({}); }}>重置</button>
      </div>
      <RunTable agents={agents} rows={filtered.slice(current * pageSize, (current + 1) * pageSize)} open={open} />
      <footer className={styles.pagination}>
        <button className="icon-button" aria-label="上一页" disabled={!current}
          onClick={() => setPage(current - 1)}><ChevronLeft size={17} /></button>
        {current + 1} / {pages}
        <button className="icon-button" aria-label="下一页" disabled={current >= pages - 1}
          onClick={() => setPage(current + 1)}><ChevronRight size={17} /></button>
      </footer>
    </section>
  );
};

export { RunHistory };
export default RunHistory;
