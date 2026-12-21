/**
 * 按地址栏中的范围查看运行记录，支持刷新和前进后退恢复列表。
 * @author Codex
 * @date 2026-12-21
 */
import React, { useMemo } from 'react';
import { Link, useSearchParams } from 'umi';
import { ChevronLeft, ChevronRight } from 'lucide-react';

import styles from './index.less';
import { matchRun } from '@/utils/dashboard';
import RunFilters from './components/RunFilters';
import { RunTable } from '@/components/RunTable';
import type { RunFilter } from '@/types/Dashboard';
import { useWorkspace } from '@/hooks/use-workspace';
import { ACTIVITY_PATH } from '../../../config/routes';
import { historyQuery, readHistoryQuery } from '@/utils/history-query';

const PAGE_SIZE = 10;

// 页面内部从零计数，展示时从第一页开始。
interface HistoryPaginationProps {
  current: number;
  pages: number;
  setPage: (index: number) => void; // 由页面保留当前筛选条件并修改地址
}

/**
 * 按筛选结果切换页码，空列表和单页列表都禁用翻页。
 * @param props - 经过边界校正的当前页、总页数和翻页回调。
 * @returns 供键盘和读屏用户操作的翻页栏。
 */
const HistoryPagination: React.FC<HistoryPaginationProps> = ({ current, pages, setPage }) => (
  <footer className={styles.pagination}>
    <button
      type="button"
      className="icon-button"
      aria-label="上一页"
      disabled={!current}
      onClick={() => setPage(current - 1)}
    >
      <ChevronLeft size={17} />
    </button>
    <span aria-live="polite">
      {current + 1} / {pages}
    </span>
    <button
      type="button"
      className="icon-button"
      aria-label="下一页"
      disabled={current >= pages - 1}
      onClick={() => setPage(current + 1)}
    >
      <ChevronRight size={17} />
    </button>
  </footer>
);

/**
 * 先按条件筛选完整记录，再取当前页。筛选变化时回到第一页，翻页时保留原条件。
 *
 * @returns 包含匹配总数、可见记录与翻页操作的运行历史页。
 */
const RunHistory: React.FC = () => {
  const [params, setParams] = useSearchParams(); // 浏览器和图表跳转共用一份筛选条件
  const { filter, page } = useMemo(() => readHistoryQuery(params), [params]);
  const {
    workspace: { data, rows, isDemo },
    openRun,
  } = useWorkspace();
  const filtered = useMemo(() => rows.filter((row) => matchRun(row, filter)), [filter, rows]);

  // 刷新后记录可能变少，超出末页时显示最后一页；空列表保留 1 / 1。
  const pages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const current = Math.min(pages - 1, page);
  const start = current * PAGE_SIZE;

  // 页码内部从零开始，由序列化函数转换为可分享的页码。
  const setPage = (index: number): void => setParams(historyQuery(filter, index));

  // 不传入旧页码，避免缩小筛选范围后仍停留在后续页。
  const update = (change: RunFilter): void => setParams(historyQuery({ ...filter, ...change }));

  return (
    <section className="panel list-panel">
      <header className="section-head">
        <h2>
          运行记录 <small>{filtered.length}</small>
        </h2>
        <Link className="link" to={ACTIVITY_PATH}>
          飞书实况
        </Link>
      </header>
      <RunFilters
        includeActivity={!isDemo}
        agents={data.agents}
        schedules={data.schedules}
        filter={filter}
        update={update}
        reset={() => setParams({})}
      />
      <RunTable agents={data.agents} rows={filtered.slice(start, start + PAGE_SIZE)} open={openRun} />
      <HistoryPagination current={current} pages={pages} setPage={setPage} />
    </section>
  );
};

export default RunHistory;
