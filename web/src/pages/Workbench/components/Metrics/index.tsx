import React, { useId } from 'react';
import { ArrowDownRight, ArrowUpRight } from 'lucide-react';

import styles from './index.less';
import { curve } from '../../utils/charts';
import { METRICS } from '../../constants/charts';
import type { ChartProps } from '../../types/Charts';

interface MetricsProps extends ChartProps {
  reviewing: boolean;
}

const Sparkline: React.FC<{ values: number[] }> = ({ values }) => {
  const id = useId();
  const min = Math.min(...values);
  const spread = Math.max(...values) - min;
  const path = curve(values, 104, n => 35 - (n - min) * 31 / (spread || 1));

  return (
    <svg viewBox="0 0 104 46" className={styles.spark} aria-hidden="true">
      <defs>
        <linearGradient id={id} x2="0" y2="1">
          <stop stopColor="currentColor" stopOpacity=".26" />
          <stop offset="1" stopColor="currentColor" stopOpacity="0" />
        </linearGradient>
      </defs>
      <path d={`${path} L104 46 H0Z`} fill={`url(#${id})`} />
      <path d={path} fill="none" stroke="currentColor" strokeWidth="2.1" strokeLinecap="round" />
    </svg>
  );
};

// 指标卡点击后按统计口径筛选当天记录。
const Metrics: React.FC<MetricsProps> = ({ days, showRuns, reviewing }) => {
  const today = days.at(-1)!;
  const yesterday = days.at(-2)!;
  return (
    <div className={styles.metrics}>
      {METRICS.map(({ key, label, unit, icon: Icon, color, status }) => {
        const value = today[key];
        const previous = yesterday[key];
        const millis = key === 'average' && value !== null && value < 1;
        const number = value === null ? '—' : millis ? Math.round(value * 1000)
          : unit ? value.toFixed(1) : value.toLocaleString();
        const change = value === null || !previous ? null : +((value - previous) / previous * 100).toFixed(1);
        const increase = (change ?? 0) > 0;
        const positive = increase === (key === 'total' || key === 'success');
        const Arrow = increase ? ArrowUpRight : ArrowDownRight;
        const values = days.slice(-14).map(day => day[key] ?? 0);
        return (
          <button type="button" className={`panel ${styles.metric}`} key={key}
            style={{ '--accent': color } as React.CSSProperties}
            onClick={() => showRuns({ from: today.date, until: today.date, status })}>
            <span className={styles.label}>
              <span><Icon size={18} strokeWidth={2.15} /></span>
              {reviewing && key === 'total' ? '当日执行次数' : label}
            </span>
            <span className={styles.number}>
              {number}
              {value !== null && <small>{millis ? 'ms' : unit}</small>}
            </span>
            <span className={styles.change}>
              {reviewing ? '较前日' : '较昨日'}
              {change ? (
                <b className={positive ? styles.good : styles.bad}>
                  <Arrow size={15} strokeWidth={2.4} />{Math.abs(change)}%
                </b>
              ) : change === 0 ? '持平' : ' —'}
            </span>
            <Sparkline values={values} />
          </button>
        );
      })}
    </div>
  );
};

export default Metrics;
