/**
 * 趋势图和指标小折线的坐标计算，以及智能体占比汇总。
 * @author Codex
 * @date 2026-12-21
 */
import type { SharePart } from '../types/charts-data';
import type { Agent, Day, RunRow } from '@/types/Dashboard';

/**
 * 用三次贝塞尔曲线连接每日数据。局部极值处使用水平切线，避免折线越过真实峰谷。
 * @param values - 按时间升序排列的数值。
 * @param width - SVG 坐标系中的绘图宽度。
 * @param scale - 将数值换算为纵坐标，数值越大通常越靠上。
 * @returns SVG 路径。没有数据时返回空字符串。
 */
export const curve = (values: number[], width: number, scale: (n: number) => number): string => {
  const ys = values.map(scale);
  if (!ys.length) return '';

  let path = `M0,${ys[0]}`;
  if (ys.length === 1) return path;

  const step = width / (ys.length - 1);
  const slope = ys.map((y, i) => {
    if (i === 0) return ys[1] - y;
    if (i === ys.length - 1) return y - ys[i - 1];
    const left = y - ys[i - 1];
    const right = ys[i + 1] - y;
    return left * right > 0 ? (2 * left * right) / (left + right) : 0;
  });

  for (let i = 1; i < ys.length; i++) {
    const x = i * step;
    const start = `${x - 0.64 * step},${ys[i - 1] + 0.36 * slope[i - 1]}`;
    const end = `${x - 0.36 * step},${ys[i] - 0.36 * slope[i]}`;
    path += ` C${start} ${end} ${x},${ys[i]}`;
  }
  return path;
};

/**
 * 让四段纵轴刻度覆盖当前可见曲线的最高点。
 * @param max - 本周期和启用对比时上周期的最大执行次数。
 * @returns 相邻网格线间的整数次数。全为零时仍保留刻度。
 */
export const tickSize = (max: number): number => {
  const base = 10 ** Math.floor(Math.log10(Math.max(max / 4, 1)));
  return [1, 1.5, 2, 2.5, 3, 4, 5, 6, 8, 10].map(n => Math.ceil(n * base)).find(n => 4 * n >= max)!;
};

/**
 * 缩短趋势图刻度和悬浮提示中的日期。
 * @param day - 日期为 YYYY-MM-DD 的每日汇总。
 * @returns MM/DD 格式的月日。
 */
export const shortDate = (day: Day): string => day.date.slice(5).replace('-', '/');

/**
 * 按团队顺序统计执行次数。找不到智能体的记录也计入分母，单独归为“未关联”。
 * @param agents - 当前数据源的智能体，顺序决定图例与头像的配色。
 * @param runs - 所选周期内的全部运行记录，包括运行中和跳过的记录。
 * @returns 图例和环形图共用的次数、百分比及圆弧起点。
 */
export const agentShares = (agents: Agent[], runs: RunRow[]): SharePart[] => {
  const counts = new Map<string | undefined, number>();
  for (const row of runs) counts.set(row.agent?.id, (counts.get(row.agent?.id) ?? 0) + 1);
  const groups: { id?: string; name: string }[] = [...agents];
  if (counts.has(undefined)) groups.push({ name: '未关联' });

  let offset = 0;
  return groups.map(({ name, id }) => {
    const count = counts.get(id) || 0;
    const ratio = count * 100 / (runs.length || 1);
    const part = { name, id, count, ratio, offset };
    offset += ratio;
    return part;
  });
};
