/**
 * 周期选择器的受控值与变更回调。
 * @author Codex
 * @date 2026-12-21
 */
import type { Period } from '../../types/charts-data';

// 用所属图表的标题区分两个周期选择器。
export interface PeriodSelectProps {
  title: string;
  value: Period;
  change: (period: Period) => void;
}
