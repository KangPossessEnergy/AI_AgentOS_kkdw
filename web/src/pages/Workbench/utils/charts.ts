import type { Agent, Day, RunRow } from '@/types/Dashboard';

// 在局部极值处使用水平切线，防止曲线超出实际取值范围。
export const curve = (values: number[], width: number, scale: (n: number) => number): string => {
  const ys = values.map(scale);
  const step = width / (ys.length - 1);
  const slope = ys.map((y, i) => {
    const left = y - ys[i - 1];
    const right = ys[i + 1] - y;
    if (i === 0) return right;
    if (i === ys.length - 1) return left;
    return left * right > 0 ? (2 * left * right) / (left + right) : 0;
  });
  let path = `M0,${ys[0]}`;
  for (let i = 1; i < ys.length; i++) {
    const x = i * step;
    const start = `${x - 0.64 * step},${ys[i - 1] + 0.36 * slope[i - 1]}`;
    const end = `${x - 0.36 * step},${ys[i] - 0.36 * slope[i]}`;
    path += ` C${start} ${end} ${x},${ys[i]}`;
  }
  return path;
};

export const tickSize = (max: number): number => {
  const base = 10 ** Math.floor(Math.log10(Math.max(max / 4, 1)));
  return [1, 1.5, 2, 2.5, 3, 4, 5, 6, 8, 10].map(n => Math.ceil(n * base)).find(n => 4 * n >= max)!;
};

export const shortDate = (day: Day): string => day.date.slice(5).replace('-', '/');

interface SharePart {
  name: string;
  id?: string;
  count: number;
  ratio: number;
  offset: number;
}

// 保持团队顺序。已移除任务或智能体的记录单列为「未关联」，运行总数与趋势图一致。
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
