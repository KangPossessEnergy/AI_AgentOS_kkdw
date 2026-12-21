/**
 * 工作台图表共享的数据和下钻条件。
 * @author Codex
 * @date 2026-12-21
 */
import type { Day, RunFilter } from '@/types/Dashboard';
import type { PERIOD_TICKS } from '../constants/charts';

// 趋势和占比各自选择统计天数，选项与横轴刻度配置保持一致。
export type Period = keyof typeof PERIOD_TICKS;

// 每个图表都从相同的工作空间快照取数。
export interface ChartProps {
  days: Day[]; // 按日期升序补齐 60 天，最后一天是看板选中的日期
  showRuns: (filter: RunFilter) => void; // 将筛选条件交给运行记录页
}

// 占比图的一段圆弧和对应图例。
export interface SharePart {
  id?: string; // 无法关联智能体时为空
  name: string;
  count: number;
  ratio: number; // 占本周期全部运行的百分比，保留绘图精度
  offset: number; // 前面所有圆弧的累计百分比
}
