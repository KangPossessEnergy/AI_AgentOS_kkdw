/**
 * 演示从图例或圆弧选择智能体，查看对应周期的筛选结果。
 * @author Codex
 * @date 2026-12-21
 */
import React, { useState } from 'react';

import Share from './index';
import styles from '../../index.less';
import type { RunFilter } from '@/types/Dashboard';
import { DEMO_AGENTS, DEMO_DAYS } from '../demo-data';

/**
 * 选择某个智能体后保留图表，直接展示原本传给记录页的条件。
 * @returns 占比图和选中的智能体、起止日期。
 */
const ShareDemo: React.FC = () => {
  const [filter, setFilter] = useState<RunFilter>(); // 未点击图例或圆弧时没有筛选结果。

  return (
    <div className={styles.charts}>
      <Share agents={DEMO_AGENTS} days={DEMO_DAYS} showRuns={setFilter} />
      {filter && <output>{filter.agentId} · {filter.from} 至 {filter.until}</output>}
    </div>
  );
};

export default ShareDemo;
