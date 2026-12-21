/**
 * 执行次数趋势和上周期对比开关。
 * @author Codex
 * @date 2026-12-21
 */
import React, { useState } from 'react';

import Plot from './Plot';
import styles from './index.less';
import PeriodSelect from '../PeriodSelect';
import type { ChartProps, Period } from '../../types/charts-data';

/**
 * 对比截至看板选中日的两个连续周期，允许隐藏上周期数据。
 * @param props - 按日汇总与打开指定日期运行记录的回调。
 * @returns 独立维护统计周期和对比开关的趋势图。
 */
const Trend: React.FC<ChartProps> = ({ days, showRuns }) => {
  const [period, setPeriod] = useState<Period>(7); // 默认展示截至所选日的近七天。
  const [compare, setCompare] = useState(true); // 虚线显示紧邻本周期之前的同等天数。

  return (
    <section className="panel">
      <header className="section-head">
        <h2>执行趋势</h2>
        <div className={styles.legend}>
          <span>本周期</span>
          <button type="button" aria-pressed={compare} onClick={() => setCompare(value => !value)}
            title="切换上周期对比">上周期</button>
        </div>
        <PeriodSelect title="执行趋势" value={period} change={setPeriod} />
      </header>
      {/* 切换周期时重建绘图区，清掉上一个周期停留的日期提示。 */}
      <Plot key={period} days={days} showRuns={showRuns} period={period} compare={compare} />
    </section>
  );
};

export default Trend;
