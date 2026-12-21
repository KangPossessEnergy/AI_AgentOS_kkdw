/**
 * 指标卡的展示和筛选约定，以及趋势图横轴刻度。
 * @author Codex
 * @date 2026-12-21
 */
import { CircleCheck, CircleX, Clock3, Layers3 } from 'lucide-react';

// 总次数包含所有状态。成功率和平均耗时只查看成功与失败记录，失败卡只查看失败记录。
export const METRICS = [
  { key: 'total', label: '今日执行次数', unit: '', icon: Layers3, status: undefined },
  { key: 'success', label: '执行成功率', unit: '%', icon: CircleCheck, status: 'finished' },
  { key: 'average', label: '平均耗时', unit: 's', icon: Clock3, status: 'finished' },
  { key: 'failures', label: '执行失败', unit: '', icon: CircleX, status: 'failed' },
] as const;

// 各周期只标七个日期，首尾都保留；其余日期仍可聚焦和点击。
export const PERIOD_TICKS = {
  7: [0, 1, 2, 3, 4, 5, 6],
  14: [0, 2, 4, 6, 8, 10, 13],
  30: [0, 5, 10, 15, 20, 25, 29],
} as const;
