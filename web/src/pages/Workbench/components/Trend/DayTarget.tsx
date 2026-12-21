/**
 * 选择某一天查看执行次数、上周期对照和运行明细。
 * @author Codex
 * @date 2026-12-21
 */
import React from 'react';

import styles from './index.less';
import type { DayTargetProps } from './types';
import { shortDate } from '../../utils/charts';

/**
 * 聚焦时展示日期对比，点击时将起止日期同时限定为当天。
 * @param props - 当前日期、可选的上周期日期、刻度位置和交互状态。
 * @returns 覆盖当前日期整列的按钮，横轴省略日期时仍可操作。
 */
const DayTarget: React.FC<DayTargetProps> = props => {
  const { day, prior, y, tick, marked, alignEnd, active, highlight, showRuns } = props;
  const { date, total } = day;

  return (
    <button type="button" className={styles.dayTarget} aria-label={`${date} 执行 ${total} 次，查看记录`}
      onMouseEnter={() => highlight(date)} onMouseLeave={() => highlight(null)}
      onFocus={() => highlight(date)} onBlur={() => highlight(null)}
      onClick={() => showRuns({ from: date, until: date })}>
      {tick >= 0 && (
        <span className={styles.xLabel} data-minor={tick % 2 === 1}>{shortDate(day)}</span>
      )}
      {(marked || active) && (
        <svg className={styles.dot} width="20" height="100%" aria-hidden="true">
          {active && <circle cx="10" cy={`${y}%`} r="9" fill="#fd7b35" fillOpacity="0.15" />}
          <circle cx="10" cy={`${y}%`} r="3" fill={active ? '#f8712e' : 'white'} stroke="#f8712e" strokeWidth="2" />
        </svg>
      )}
      {active && (
        <span className={styles.crosshair}>
          <span className={`${styles.tip} ${alignEnd ? styles.alignEnd : ''}`}>
            <b>{shortDate(day)} · {total} 次</b>
            {prior && <span>{shortDate(prior)} · {prior.total} 次</span>}
          </span>
        </span>
      )}
    </button>
  );
};

export default DayTarget;
