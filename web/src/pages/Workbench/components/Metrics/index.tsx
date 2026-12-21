/**
 * 工作台的单日执行指标。
 * @author Codex
 * @date 2026-12-21
 */
import React from 'react';

import styles from './index.less';
import MetricCard from './MetricCard';
import type { MetricsProps } from './types';
import { METRICS } from '../../constants/charts';

/**
 * 按统一的指标顺序展示同一天的统计结果。
 * @param props - 截至所选日期的汇总、是否回顾历史和查看记录的回调。
 * @returns 执行次数、成功率、平均耗时和失败次数四张卡片。
 */
const Metrics: React.FC<MetricsProps> = props => (
  <div className={styles.metrics}>
    {METRICS.map(metric => <MetricCard key={metric.key} metric={metric} {...props} />)}
  </div>
);

export default Metrics;
