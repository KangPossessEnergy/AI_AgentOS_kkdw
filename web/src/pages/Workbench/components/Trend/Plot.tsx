/**
 * 执行趋势图的坐标轴、曲线和日期选择区域。
 * @author Codex
 * @date 2026-12-21
 */
import React, { useId, useState } from 'react';

import styles from './index.less';
import DayTarget from './DayTarget';
import type { TrendProps } from './types';
import { curve, tickSize } from '../../utils/charts';
import { PERIOD_TICKS } from '../../constants/charts';

/**
 * 两条曲线共用纵轴，按周期内的第几天一一对应。
 * @param props - 截至选中日的汇总、显示天数、对比开关与记录入口。
 * @returns 四等分网格、执行次数曲线和可用键盘选择的日期。
 */
const Plot: React.FC<TrendProps> = ({ days, showRuns, period, compare }) => {
  const [highlight, setHighlight] = useState<string | null>(null); // 当前悬停或聚焦的日期。
  const id = useId(); // 渐变仅供当前图表使用。

  const current = days.slice(-period);
  const earlier = compare ? days.slice(-2 * period, -period) : [];
  const values = current.map(day => day.total);
  const prior = earlier.map(day => day.total);
  const step = tickSize(Math.max(...values, ...prior));
  const ticks: readonly number[] = PERIOD_TICKS[period];

  // 纵轴划分为四段，零次执行位于 SVG 底边。
  const y = (value: number): number => 100 - value * 25 / step;
  const path = curve(values, 600, y);

  return (
    <div className={styles.plot}>
      <div className={styles.ticks} aria-hidden="true">
        {[0, 1, 2, 3, 4].map(i => <div key={i}><span>{i * step}</span></div>)}
      </div>
      <svg className={styles.curves} viewBox="0 0 600 100" preserveAspectRatio="none" aria-hidden="true">
        <defs>
          <linearGradient id={id} x2="0" y2="1">
            <stop stopColor="#ff9445" stopOpacity=".35" />
            <stop offset="1" stopColor="#ffad66" stopOpacity=".025" />
          </linearGradient>
        </defs>
        <path d={`${path} L600,100 H0Z`} fill={`url(#${id})`} />
        {compare && <path d={curve(prior, 600, y)} fill="none" stroke="#e5b174" strokeWidth="2" strokeDasharray="5 6" />}
        <path d={path} fill="none" stroke="#f8712e" strokeWidth="2.8" />
      </svg>
      <div className={styles.targets}>
        {current.map((day, i) => (
          <DayTarget key={day.date} day={day} prior={earlier[i]} y={y(day.total)} tick={ticks.indexOf(i)}
            marked={period === 7 || i === period - 1} alignEnd={i >= (period - 1) / 2}
            active={highlight === day.date} highlight={setHighlight} showRuns={showRuns} />
        ))}
      </div>
    </div>
  );
};

export default Plot;
