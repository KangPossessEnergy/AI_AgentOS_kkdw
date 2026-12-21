/**
 * 单项指标、前日对比和运行明细入口。
 * @author Codex
 * @date 2026-12-21
 */
import React from 'react';
import { ArrowDownRight, ArrowUpRight } from 'lucide-react';

import styles from './index.less';
import Sparkline from './Sparkline';
import type { MetricCardProps } from './types';

// 成功率使用相对变化，与次数、耗时的对比口径一致。前一天为零或缺少任一数据时不计算。
const relativeChange = (value: number | null, previous: number | null): number | null => {
  if (value === null || !previous) return null;
  return Number(((value - previous) / previous * 100).toFixed(1));
};

// 耗时以秒传入，不足一秒换算成毫秒，避免短任务显示为 0.0 秒。
const displayValue = (value: number | null, unit: string): [string, string] => {
  if (value === null) return ['—', ''];
  if (unit === 's' && value < 1) return [String(Math.round(value * 1000)), 'ms'];
  return [unit ? value.toFixed(1) : value.toLocaleString(), unit];
};

// 用箭头指示变动方向，用颜色区分有利和不利的变化。
const displayChange = (change: number | null, higherIsBetter: boolean): React.ReactNode => {
  if (change === null) return ' —';
  if (!change) return '持平';
  const increase = change > 0;
  const Arrow = increase ? ArrowUpRight : ArrowDownRight;
  return (
    <b className={increase === higherIsBetter ? styles.good : styles.bad}>
      <Arrow size={15} strokeWidth={2.4} />{Math.abs(change)}%
    </b>
  );
};

/**
 * 展示所选日期的一个指标，点击后按该指标对应的执行状态筛选当天记录。
 * @param props - 指标定义、按日汇总和查看记录的回调。
 * @returns 包含指标值、变化方向和近 14 天小折线的按钮。
 */
const MetricCard: React.FC<MetricCardProps> = ({ metric, days, reviewing, showRuns }) => {
  const { key, label, unit, icon: Icon, status } = metric;
  const selectedDay = days.at(-1)!;
  const value = selectedDay[key];
  const [number, suffix] = displayValue(value, unit);
  const change = relativeChange(value, days.at(-2)![key]);
  const values = days.slice(-14).map(day => day[key] ?? 0);

  return (
    <button type="button" className={`panel ${styles.metric} ${styles[key]}`}
      onClick={() => showRuns({ from: selectedDay.date, until: selectedDay.date, status })}>
      <span className={styles.label}>
        <span><Icon size={18} strokeWidth={2.15} /></span>
        {reviewing && key === 'total' ? '当日执行次数' : label}
      </span>
      <span className={styles.number}>
        {number}
        {value !== null && <small>{suffix}</small>}
      </span>
      <span className={styles.change}>
        {reviewing ? '较前日' : '较昨日'}
        {displayChange(change, key === 'total' || key === 'success')}
      </span>
      <Sparkline values={values} />
    </button>
  );
};

export default MetricCard;
