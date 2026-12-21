/**
 * 工作台的智能体执行占比。
 * @author Codex
 * @date 2026-12-21
 */
import React, { useMemo, useState } from 'react';

import Donut from './Donut';
import Legend from './Legend';
import styles from './index.less';
import { Empty } from '@/components';
import type { ShareProps } from './types';
import PeriodSelect from '../PeriodSelect';
import { agentShares } from '../../utils/charts';
import type { Period } from '../../types/charts-data';

/**
 * 按智能体分组，悬停圆弧或聚焦图例时同步高亮并展示该组执行次数。
 * @param props - 智能体清单、按日统计和打开运行记录的回调。
 * @returns 可独立切换周期的环形图，周期内没有记录时显示空态。
 */
const Share: React.FC<ShareProps> = ({ agents, days, showRuns }) => {
  const [period, setPeriod] = useState<Period>(7); // 只影响占比图，趋势图保留自己的周期。
  const [active, setActive] = useState<number | null>(null); // 尚未选择智能体时在圆心展示总数。

  // 图例悬停只改变高亮状态，无需重复合并每一天的记录。
  const { parts, total, from, until } = useMemo(() => {
    const range = days.slice(-period);
    const runs = range.flatMap(day => day.runs);
    return {
      parts: agentShares(agents, runs),
      total: runs.length,
      from: range[0].date,
      until: range.at(-1)!.date,
    };
  }, [agents, days, period]);

  // 未关联也是独立筛选条件，省略 agentId 会误查全部记录。
  const drill = (agentId?: string): void => {
    showRuns({ agentId: agentId ?? 'unlinked:', from, until });
  };

  const distribution = { parts, active, highlight: setActive, drill };

  return (
    <section className="panel">
      <header className="section-head">
        <h2>智能体执行占比</h2>
        <PeriodSelect title="智能体执行占比" value={period} change={setPeriod} />
      </header>
      {!total ? <Empty>该时段暂无运行记录</Empty> : (
        <div className={styles.body}>
          <Donut {...distribution} total={total} />
          <Legend {...distribution} />
        </div>
      )}
    </section>
  );
};

export default Share;
