import { CircleCheck, CircleX, Clock3, Layers3 } from 'lucide-react';

export const METRICS = [
  { key: 'total', label: '今日执行次数', unit: '', icon: Layers3, color: '#f87938', status: undefined },
  { key: 'success', label: '执行成功率', unit: '%', icon: CircleCheck, color: '#38ab87', status: 'finished' },
  { key: 'average', label: '平均耗时', unit: 's', icon: Clock3, color: '#f0a329', status: 'finished' },
  { key: 'failures', label: '执行失败', unit: '', icon: CircleX, color: '#ee7367', status: 'failed' },
] as const;

// 以周期天数为键，刻度同时覆盖起始日和截止日。
export const PERIOD_TICKS: Record<number, number[]> = {
  7: [0, 1, 2, 3, 4, 5, 6],
  14: [0, 2, 4, 6, 8, 10, 13],
  30: [0, 5, 10, 15, 20, 25, 29],
};
