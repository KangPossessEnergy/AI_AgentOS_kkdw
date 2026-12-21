/**
 * 执行趋势的取数范围和单日交互参数。
 * @author Codex
 * @date 2026-12-21
 */
import type { Day } from '@/types/Dashboard';
import type { ChartProps, Period } from '../../types/charts-data';

// 趋势图的周期与智能体占比独立。
export interface TrendProps extends ChartProps {
  period: Period;
  compare: boolean; // 关闭对比时，上周期不参与纵轴刻度计算
}

// 单日按钮同时负责悬停提示、键盘聚焦与打开明细。
export interface DayTargetProps {
  day: Day;
  prior?: Day; // 开启对比时才提供上周期相同位置的日期
  y: number; // 自绘图区顶部算起的纵坐标百分比
  tick: number; // 当前周期的刻度序号，-1 表示不展示日期
  alignEnd: boolean; // 右半区的提示向左展开
  marked: boolean; // 默认显示标记点，未标记的日期在聚焦时也能显示
  active: boolean;
  highlight: (date: string | null) => void;
  showRuns: ChartProps['showRuns'];
}
