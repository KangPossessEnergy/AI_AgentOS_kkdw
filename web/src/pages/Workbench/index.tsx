/**
 * 工作台入口，统一当前数据源、日期与运行记录的跳转条件。
 * @author Codex
 * @date 2026-12-21
 */
import React from 'react';

import styles from './index.less';
import Share from './components/Share';
import Trend from './components/Trend';
import Metrics from './components/Metrics';
import Welcome from './components/Welcome';
import { Recent } from '@/components/RunTable';
import { useWorkspace } from '@/hooks/use-workspace';

/**
 * 组合执行概览、趋势、智能体占比和最近运行。
 * @returns 根据工作空间选中日期展示的工作台。
 */
const Workbench: React.FC = () => {
  const { workspace, showRuns, openRun, running } = useWorkspace();
  const { data, days, rows, date, reviewing } = workspace;

  // 今天显示所有日期的最近记录；历史回顾的列表与“查看全部”都限定当天。
  const recentRows = reviewing ? days.at(-1)!.runs : rows;

  // 保留历史回顾的日期范围，避免跳转后混入其他日期的记录。
  const viewAll = (): void => showRuns(reviewing ? { from: date, until: date } : {});

  return (
    <>
      <Welcome workspace={workspace} active={running.size} />
      <Metrics days={days} showRuns={showRuns} reviewing={reviewing} />
      <div className={styles.charts}>
        <Trend days={days} showRuns={showRuns} />
        <Share days={days} agents={data.agents} showRuns={showRuns} />
      </div>
      <Recent agents={data.agents} rows={recentRows} reviewing={reviewing} more={viewAll} open={openRun} />
    </>
  );
};

export default Workbench;
