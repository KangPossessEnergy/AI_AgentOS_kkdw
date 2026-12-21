import type { DashboardData } from '@/types/Dashboard';

const agents = [
  { id: 'ceo-assistant', name: 'CEO 助理', engine: 'Claude' },
  { id: 'developer', name: '开发工程师', engine: 'Codex' },
  { id: 'product', name: '产品经理', engine: 'Claude' },
  { id: 'analyst', name: '数据分析师', engine: 'Codex' },
];

// 每个智能体三项任务，分别记录任务标识、名称和间隔分钟数。
const tasks = [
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
const counts = [148, 109, 91, 138, 80, 106, 62, 74, 96, 56, 78, 40, 56, 32];
const failureCounts = [4, 6, 4, 8, 6, 7, 5, 8, 7, 5, 6, 4, 4, 2];
const averages = [24, 28, 26, 27, 32, 26, 25, 29, 28, 31, 22, 24, 29, 26];
const recentAges = [6, 52, 87, 125, 163, 194];

export const createDemo = (now: Date): DashboardData => {
  const schedules = tasks.map(([id, name, minutes], index) => {
    const interval = minutes * 60_000;
    const next = (Math.floor(now.getTime() / interval) + 1) * interval;
    return {
      id, name,
      agentId: agents[Math.floor(index / 3)].id,
      rule: minutes < 60 ? `每 ${minutes} 分钟` : `每 ${minutes / 60} 小时`,
      status: 'active' as const,
      nextRunAt: new Date(next).toISOString(),
    };
  });

  const runs: DashboardData['runs'] = [];
  let end = now.getTime();
  for (let day = 0; day < 60; day++) {
    const start = new Date(now.getFullYear(), now.getMonth(), now.getDate() - day).getTime();
    const count = counts[day] ?? 47 + (day * 37) % 81;
    const failures = failureCounts[day] ?? 1 + (day * 3) % 7;
    const average = averages[day] ?? 20 + (day * 7) % 13;

    for (let i = 0; i < count; i++) {
      // 遍历 0～99 的置换，按约 38%、28%、20%、14% 分给四个智能体。
      const slot = (12 + i * 27 + day * 11) % 100;
      const agent = slot < 38 ? 0 : slot < 66 ? 1 : slot < 86 ? 2 : 3;
      const schedule = schedules[agent * 3 + Math.floor(i / 4) % 3];
      const running = day === 0 && (i === 0 || i === 5);
      const failed = i >= 3 && (i - 3) * failures % count < failures;
      const duration = (average + (i * 17 + day * 5) % 31 - 15) * 1000;
      const age = (i + 0.5) * (end - start) / count;
      const recent = day === 0 && i < recentAges.length;
      const time = end - Math.floor(recent ? Math.min(age, recentAges[i] * 1000) : age);
      runs.push({
        id: `demo-${start.toString(36)}-${i}`,
        scheduleId: schedule.id,
        startedAt: new Date(time).toISOString(),
        status: running ? 'running' : failed ? 'failed' : 'succeeded',
        completedAt: running ? undefined : new Date(Math.min(time + duration, end)).toISOString(),
      });
    }
    end = start;
  }
  return { agents, schedules, runs };
};
