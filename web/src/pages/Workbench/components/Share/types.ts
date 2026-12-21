/**
 * 智能体占比和图例联动参数。
 * @author Codex
 * @date 2026-12-21
 */
import type { Agent } from '@/types/Dashboard';
import type { ChartProps, SharePart } from '../../types/charts-data';

// 智能体列表决定图例顺序和颜色，停用后找不到归属的记录单独汇总。
export interface ShareProps extends ChartProps {
  agents: Agent[];
}

// 环形图和图例共用选中位置、明细入口及同一份分组结果。
export interface DistributionProps {
  parts: SharePart[];
  active: number | null; // 悬停或聚焦的图例下标，空值时展示总数
  highlight: (index: number | null) => void;
  drill: (agentId?: string) => void; // 省略标识时打开未关联记录
}

// 圆心总数来自所选周期的全部记录。
export interface DonutProps extends DistributionProps {
  total: number;
}
