import type { DashboardData, Day, Run, RunFilter, RunRow, Summary } from '@/types/Dashboard';

export const statusNames = {
  running: '运行中', succeeded: '成功', failed: '失败', skipped: '已跳过',
  active: '已启用', paused: '已暂停', completed: '已完成', finished: '已结束',
};

export const getRows = ({ runs, agents, schedules }: DashboardData): RunRow[] => {
  const tasks = new Map(schedules.map(item => [item.id, item]));
  const team = new Map(agents.map(item => [item.id, item]));
  return runs.map(run => {
    const schedule = tasks.get(run.scheduleId);
    return { ...run, schedule, agent: schedule && team.get(schedule.agentId) };
  }).sort((a, b) => Date.parse(b.startedAt) - Date.parse(a.startedAt));
};

const pad = (value: number): string => String(value).padStart(2, '0');

// 以浏览器所在时区的自然日分组，避免 UTC 跨日。
export const dateKey = (time: Date | string, offset = 0): string => {
  const d = new Date(time);
  d.setDate(d.getDate() + offset);
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
};

export const localTime = (time: string, full = false): string => {
  const d = new Date(time);
  const date = dateKey(d);
  const clock = `${pad(d.getHours())}:${pad(d.getMinutes())}:${pad(d.getSeconds())}`;
  return `${full ? date : date.slice(5).replace('-', '/')} ${clock}`;
};

export const seconds = (run: Run): number | undefined =>
  run.completedAt ? Math.max(0, Date.parse(run.completedAt) - Date.parse(run.startedAt)) / 1000 : undefined;

export const duration = (run: Run): string => {
  const value = seconds(run);
  if (value === undefined) return '—';
  if (value < 1) return `${Math.round(value * 1000)} 毫秒`;
  return value < 60 ? `${+value.toFixed(1)} 秒` : `${Math.floor(value / 60)} 分 ${Math.floor(value % 60)} 秒`;
};

export const matchRun = (row: RunRow, filter: RunFilter): boolean => {
  if (filter.agentId === 'unlinked:') {
    if (row.agent) return false;
  } else if (filter.agentId && row.schedule?.agentId !== filter.agentId) return false;
  if (filter.scheduleId && row.scheduleId !== filter.scheduleId) return false;
  if (filter.status === 'finished') {
    if (row.status !== 'succeeded' && row.status !== 'failed') return false;
  } else if (filter.status && row.status !== filter.status) return false;
  const date = dateKey(row.startedAt);
  return (!filter.from || date >= filter.from) && (!filter.until || date <= filter.until);
};

export const summarize = (rows: Run[]): Summary => {
  const finished = rows.filter(r => r.status === 'succeeded' || r.status === 'failed');
  const failures = finished.filter(r => r.status === 'failed').length;
  const times = finished.map(seconds).filter(t => t !== undefined);
  return {
    total: rows.length,
    success: finished.length ? (1 - failures / finished.length) * 100 : null,
    average: times.length ? times.reduce((sum, n) => sum + n, 0) / times.length : null,
    failures,
  };
};

export const dailyStats = (rows: RunRow[], now: Date, days: number): Day[] => {
  const groups = new Map<string, RunRow[]>();
  for (const row of rows) {
    const key = dateKey(row.startedAt);
    if (!groups.has(key)) groups.set(key, []);
    groups.get(key)!.push(row);
  }
  return Array.from({ length: days }, (_, index) => {
    const date = dateKey(now, index - days + 1);
    const runs = groups.get(date) ?? [];
    return { date, runs, ...summarize(runs) };
  });
};
