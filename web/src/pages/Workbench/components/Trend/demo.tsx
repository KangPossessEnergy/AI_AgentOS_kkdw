/**
 * 趋势图的日期选择和明细回调示例。
 * @author Codex
 * @date 2026-12-21
 */
import React, { useState } from 'react';

import Trend from './index';
import styles from '../../index.less';
import { DEMO_DAYS } from '../demo-data';
import type { RunFilter } from '@/types/Dashboard';

/**
 * 切换周期、关闭对比或用键盘选择日期，核对输出的日期。
 * @returns 趋势图及单日筛选结果。
 */
const TrendDemo: React.FC = () => {
  const [filter, setFilter] = useState<RunFilter>(); // 只有选择日期时才记录明细条件。

  return (
    <div className={styles.charts}>
      <Trend days={DEMO_DAYS} showRuns={setFilter} />
      {filter && <output>{filter.from}</output>}
    </div>
  );
};

export default TrendDemo;
