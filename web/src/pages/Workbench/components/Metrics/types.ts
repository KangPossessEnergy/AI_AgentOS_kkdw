/**
 * 指标卡与辅助趋势线的展示数据。
 * @author Codex
 * @date 2026-12-21
 */
import type { METRICS } from '../../constants/charts';
import type { ChartProps } from '../../types/charts-data';

// 历史回顾只改变标题和对比文案，不改变指标算法。
export interface MetricsProps extends ChartProps {
  reviewing: boolean;
}

// 各指标的名称、单位、图标和点击后使用的状态条件来自同一份配置。
export interface MetricCardProps extends MetricsProps {
  metric: (typeof METRICS)[number];
}

// 小折线按时间升序连接各天数值。
export interface SparklineProps {
  values: number[];
}
