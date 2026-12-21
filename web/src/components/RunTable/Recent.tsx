/**
 * 工作台的运行记录摘要。
 * @author Codex
 * @date 2026-12-21
 */
import React from 'react';
import { ArrowRight } from 'lucide-react';

import RunTable from './RunTable';
import type { RecentProps } from './types';

const RECENT_LIMIT = 5;

/**
 * 展示最近五条运行记录，回顾历史时只展示所选日期的数据。
 *
 * @param props - 工作台已选的记录范围、回顾状态和详情与列表入口。
 * @returns 带「查看全部」入口的运行摘要。
 */
const Recent: React.FC<RecentProps> = ({ more, reviewing, rows, agents, open }) => (
  <section className="panel list-panel">
    <header className="section-head">
      <h2>{reviewing ? '当日运行' : '最近运行'}</h2>
      <button type="button" className="link" onClick={more}>查看全部 <ArrowRight size={15} /></button>
    </header>
    <RunTable agents={agents} rows={rows.slice(0, RECENT_LIMIT)} open={open} />
  </section>
);

export default Recent;
