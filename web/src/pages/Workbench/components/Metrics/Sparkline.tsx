/**
 * 指标卡右侧的短期变化曲线。
 * @author Codex
 * @date 2026-12-21
 */
import React, { useId } from 'react';

import styles from './index.less';
import { curve } from '../../utils/charts';
import type { SparklineProps } from './types';

/**
 * 每张卡按自己的取值范围绘制小折线，不同卡片的高度不能横向比较。
 * @param props - 最近 14 天的指标值，主卡片无数据时折线按零绘制。
 * @returns 仅作趋势提示的 SVG，主指标已提供可读数值。
 */
const Sparkline: React.FC<SparklineProps> = ({ values }) => {
  const id = useId(); // 每条折线独立使用渐变，避免多个指标共用第一张卡的颜色。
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

export default Sparkline;
