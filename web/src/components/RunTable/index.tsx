import React from 'react';
import { ArrowRight, ChevronRight } from 'lucide-react';

import styles from './index.less';
import { Avatar, Empty, Status } from '@/components';
import { duration, localTime } from '@/utils/dashboard';
import type { Agent, RunRow } from '@/types/Dashboard';

interface RunTableProps {
  agents: Agent[];
  rows: RunRow[];
  open: (row: RunRow) => void;
}

export const RunTable: React.FC<RunTableProps> = ({ rows, agents, open }) => (
  <div className={styles.tableWrap}>
    <table className={styles.runsTable}>
      <thead><tr>
        <th>任务名称</th><th>执行智能体</th><th>运行状态</th><th>开始时间</th><th>耗时</th><th aria-label="详情" />
      </tr></thead>
      <tbody>{rows.map(row => (
        <tr key={row.id} onClick={() => open(row)}>
          <td><button className={styles.rowTitle}>{row.schedule?.name ?? '历史任务 · ' + row.scheduleId}</button></td>
          <td><span className="agent-name">
            <Avatar index={agents.findIndex(a => a.id === row.agent?.id)} size={26} />
            {row.agent?.name ?? '未关联'}
          </span></td>
          <td><Status value={row.status} /></td>
          <td>{localTime(row.startedAt)}</td>
          <td>{duration(row)}</td>
          <td><ChevronRight size={16} /></td>
        </tr>
      ))}</tbody>
    </table>
    {!rows.length && <Empty>暂无符合条件的运行记录</Empty>}
  </div>
);

export const Recent: React.FC<RunTableProps & { more: () => void; reviewing: boolean }> = ({ more, reviewing, ...props }) => (
  <section className="panel list-panel">
    <header className="section-head">
      <h2>{reviewing ? '当日运行' : '最近运行'}</h2>
      <button className="link" onClick={more}>查看全部 <ArrowRight size={15} /></button>
    </header>
    <RunTable {...props} rows={props.rows.slice(0, 5)} />
  </section>
);
