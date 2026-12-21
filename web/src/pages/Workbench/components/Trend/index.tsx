import React, { useId, useState } from 'react';

import styles from './index.less';
import PeriodSelect from '../PeriodSelect';
import type { ChartProps } from '../../types/Charts';
import { PERIOD_TICKS } from '../../constants/charts';
import { curve, shortDate, tickSize } from '../../utils/charts';

// 执行次数趋势和上周期对比
const Trend: React.FC<ChartProps> = ({ days, showRuns }) => {
  const [period, setPeriod] = useState(7);
  const [highlight, setHighlight] = useState<number | null>(null);
  const [compare, setCompare] = useState(true);
  const id = useId();

  const current = days.slice(-period);
  const earlier = days.slice(-2 * period, -period);
  const values = current.map(day => day.total);
  const prior = earlier.map(day => day.total);
  const step = tickSize(Math.max(...values, ...(compare ? prior : [])));
  const y = (value: number): number => 100 - value * 25 / step;
  const x = (i: number): number => i * 100 / (period - 1);
  const path = curve(values, 600, y);
  const changePeriod = (next: number): void => {
    setPeriod(next);
    setHighlight(null);
  };

  return (
    <section className="panel">
      <header className="section-head">
        <h2>执行趋势</h2>
        <div className={styles.legend}>
          <span>本周期</span>
          <button type="button" aria-pressed={compare} onClick={() => setCompare(value => !value)}
            title="切换上周期对比">上周期</button>
        </div>
        <PeriodSelect title="执行趋势" value={period} change={changePeriod} />
      </header>
      <div className={styles.plot}>
        {[0, 1, 2, 3, 4].map(i => (
          <div key={i} className={styles.gridLine} style={{ bottom: i * 25 + '%' }}><span>{i * step}</span></div>
        ))}
        <svg viewBox="0 0 600 100" preserveAspectRatio="none" aria-hidden="true">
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
        {PERIOD_TICKS[period].map(i => (
          <span className={styles.xLabel} key={i} style={{ left: x(i) + '%' }}>{shortDate(current[i])}</span>
        ))}
        {current.map(({ date, total }, i) => (
          <button type="button" key={date} className={styles.dayTarget} aria-label={`${date} 执行 ${total} 次，查看记录`}
            style={{ left: Math.max(0, x(i - 0.5)) + '%', right: 100 - Math.min(100, x(i + 0.5)) + '%' }}
            onMouseEnter={() => setHighlight(i)} onMouseLeave={() => setHighlight(null)}
            onFocus={() => setHighlight(i)} onBlur={() => setHighlight(null)}
            onClick={() => showRuns({ from: date, until: date })} />
        ))}
        {current.map((day, i) => (period === 7 || i === highlight || i === period - 1) && (
          <span key={i} className={`${styles.dot} ${highlight === i ? styles.hot : ''}`}
            style={{ left: x(i) + '%', top: y(day.total) + '%' }} />
        ))}
        {highlight !== null && (
          <div className={styles.crosshair} style={{ left: x(highlight) + '%' }}>
            <div className={`${styles.tip} ${x(highlight) >= 50 ? styles.alignEnd : ''}`}>
              <b>{shortDate(current[highlight])} · {values[highlight]} 次</b>
              {compare && <span>{shortDate(earlier[highlight])} · {prior[highlight]} 次</span>}
            </div>
          </div>
        )}
      </div>
    </section>
  );
};

export default Trend;
