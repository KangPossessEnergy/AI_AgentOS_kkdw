/**
 * 单日指标与明细筛选演示。
 * @author Codex
 * @date 2026-12-21
 */
import React, { useState } from 'react';

import Metrics from './index';
import { DEMO_DAYS } from '../demo-data';
import type { RunFilter } from '@/types/Dashboard';

/**
 * 点击四张指标卡，核对全部运行、已结束和失败三种筛选条件。
 * @returns 指标卡和所选的运行状态。
 */
const MetricsDemo: React.FC = () => {
  const [filter, setFilter] = useState<RunFilter>(); // 尚未选择指标时不显示筛选结果。

  return (
    <>
      <Metrics days={DEMO_DAYS} showRuns={setFilter} reviewing={false} />
      {filter && <output>{filter.from} · {filter.status ?? '全部'}</output>}
    </>
  );
};

export default MetricsDemo;
