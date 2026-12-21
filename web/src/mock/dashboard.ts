/**
 * 生成可重复的离线演示快照，不访问 Agent OS 的计划和调度接口。
 * @author Codex
 * @date 2026-12-21
 */
import type { DashboardData, Run, Schedule } from '@/types/Dashboard';

const AGENTS = [
  { id: 'ceo-assistant', name: 'CEO 助理', engine: 'Claude' },
  { id: 'developer', name: '开发工程师', engine: 'Codex' },
  { id: 'product', name: '产品经理', engine: 'Claude' },
  { id: 'analyst', name: '数据分析师', engine: 'Codex' },
];

// 每个智能体三项任务，分别记录任务标识、名称和间隔分钟数。
const TASKS = [
  ['briefing', '工作简报生成', 60],
  ['inbox', '重要邮件整理', 30],
  ['agenda', '会议日程同步', 60],
  ['patrol', '服务端日志巡检', 30],
  ['review', '代码提交检查', 60],
  ['tests', '自动化测试回归', 120],
  ['feedback', '产品反馈整理', 60],
  ['requirements', '需求变更追踪', 120],
  ['roadmap', '迭代进度同步', 120],
  ['behavior', '用户行为数据分析', 120],
  ['metrics', '关键指标监控', 60],
  ['report', '运营报表更新', 180],
] as const;

// 从今天往前排列，保证同一份演示中不同时间区间的曲线和统计一致。
const COUNTS = [148, 109, 91, 138, 80, 106, 62, 74, 96, 56, 78, 40, 56, 32];
const FAILURE_COUNTS = [4, 6, 4, 8, 6, 7, 5, 8, 7, 5, 6, 4, 4, 2];
const AVERAGES = [24, 28, 26, 27, 32, 26, 25, 29, 28, 31, 22, 24, 29, 26];
const RECENT_AGES = [6, 52, 87, 125, 163, 194];

// 按任务间隔对齐下一次展示的时间，不创建定时器。
const createSchedules = (now: Date): Schedule[] =>
  TASKS.map(([id, name, minutes], index) => {
    const interval = minutes * 60_000;
    const next = (Math.floor(now.getTime() / interval) + 1) * interval;
    return {
      id, name, agentId: AGENTS[Math.floor(index / 3)].id,
      rule: minutes < 60 ? `每 ${minutes} 分钟` : `每 ${minutes / 60} 小时`,
      status: 'active', nextRunAt: new Date(next).toISOString(),
    };
  });

// 在 0 到 99 之间轮转，四位成员的运行占比约为 38%、28%、20%、14%。
const agentIndex = (day: number, index: number): number => {
  const slot = (12 + index * 27 + day * 11) % 100;
  return slot < 38 ? 0 : slot < 66 ? 1 : slot < 86 ? 2 : 3;
};

// 只在今天保留两条运行中记录，失败样本从第四条开始分散到当天。
const runStatus = (day: number, index: number, count: number): Run['status'] => {
  if (day === 0 && (index === 0 || index === 5)) return 'running';
  const failures = FAILURE_COUNTS[day] ?? 1 + (day * 3) % 7;
  return index >= 3 && (index - 3) * failures % count < failures ? 'failed' : 'succeeded';
};

// 今天从当前时间回推，历史日期从次日零点回推，模拟的结束时间不能超过采样边界。
const createDayRuns = (day: number, start: number, end: number, schedules: Schedule[]): Run[] => {
  const count = COUNTS[day] ?? 47 + (day * 37) % 81;
  const average = AVERAGES[day] ?? 20 + (day * 7) % 13;
  return Array.from({ length: count }, (_, index) => {
    const schedule = schedules[agentIndex(day, index) * 3 + Math.floor(index / 4) % 3];
    const status = runStatus(day, index, count);
    const duration = (average + (index * 17 + day * 5) % 31 - 15) * 1000;
    const age = (index + 0.5) * (end - start) / count;
    const recent = day === 0 && index < RECENT_AGES.length;
    const time = end - Math.floor(recent ? Math.min(age, RECENT_AGES[index] * 1000) : age);
    return {
      id: `demo-${start.toString(36)}-${index}`,
      scheduleId: schedule.id,
      startedAt: new Date(time).toISOString(),
      status,
      completedAt: status === 'running' ? undefined : new Date(Math.min(time + duration, end)).toISOString(),
    };
  });
};

/**
 * 同一采样时刻生成相同的计划和运行记录，便于离线复现筛选和图表联动。
 * @param now - 浏览器本地的采样时刻，决定今天已经过去的时间。
 * @returns 团队、定时任务和覆盖两个 30 天周期的演示记录。
 */
export const createDemo = (now: Date): DashboardData => {
  const schedules = createSchedules(now);
  const runs: Run[] = [];
  let end = now.getTime();
  for (let day = 0; day < 60; day++) {
    const start = new Date(now.getFullYear(), now.getMonth(), now.getDate() - day).getTime();
    runs.push(...createDayRuns(day, start, end, schedules));
    end = start;
  }
  return { agents: AGENTS, schedules, runs };
};
