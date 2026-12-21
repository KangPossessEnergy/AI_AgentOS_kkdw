/**
 * 工作台图表和运行历史共用的关联、筛选和统计口径。
 * @author Codex
 * @date 2026-12-21
 */
import type { DashboardData, Day, Run, RunFilter, RunRow, Schedule, Summary } from '@/types/Dashboard';

// 状态标签、任务筛选和已结束记录筛选使用同一套文案。
const STATUS_NAMES = {
  running: '运行中',
  succeeded: '成功',
  failed: '失败',
  skipped: '已跳过',
  active: '已启用',
  paused: '已暂停',
  completed: '已完成',
  finished: '已结束',
} satisfies Record<Run['status'] | Schedule['status'] | 'finished', string>;

export { STATUS_NAMES as statusNames };

/**
 * 将运行记录关联到计划和智能体。计划移除后仍保留原始运行记录。
 * @param snapshot - 同一次加载返回的三组数据。
 * @returns 开始时间从新到旧的明细，通知和最近运行从头部截取。
 */
export const getRows = ({ runs, agents, schedules }: DashboardData): RunRow[] => {
  const tasks = new Map(schedules.map((item) => [item.id, item]));
  const team = new Map(agents.map((item) => [item.id, item]));
  return runs
    .map((run) => {
      const schedule = tasks.get(run.scheduleId);
      return { ...run, schedule, agent: schedule && team.get(schedule.agentId) };
    })
    .sort((a, b) => Date.parse(b.startedAt) - Date.parse(a.startedAt));
};

// 月、日和时间各段补齐两位，便于按日期字符串比较。
const pad = (value: number): string => String(value).padStart(2, '0');

/**
 * 按浏览器所在时区计算自然日。用日历进位，兼容跨年和夏令时切换。
 * @param time - 采样时间或带时区的运行时间。
 * @param offset - 相对天数，负数回溯到之前的日期。
 * @returns YYYY-MM-DD 格式的日期，供列表筛选和图表共用。
 */
export const dateKey = (time: Date | string, offset: number = 0): string => {
  const date = new Date(time);
  date.setDate(date.getDate() + offset);
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
};

/**
 * 格式化运行时间，列表省略年份，详情保留完整日期。
 * @param time - 带时区的 ISO 时间。
 * @param full - 是否展示年份。
 * @returns 精确到秒的本地时间。
 */
export const localTime = (time: string, full: boolean = false): string => {
  const d = new Date(time);
  const date = dateKey(d);
  const clock = `${pad(d.getHours())}:${pad(d.getMinutes())}:${pad(d.getSeconds())}`;
  return `${full ? date : date.slice(5).replace('-', '/')} ${clock}`;
};

/**
 * 计算一次执行的实际耗时。
 * @param run - 包含开始时间和可选结束时间的记录。
 * @returns 非负秒数。缺少结束时间时返回 undefined，避免把未结束任务当成零秒。
 */
export const seconds = (run: Run): number | undefined =>
  run.completedAt ? Math.max(0, Date.parse(run.completedAt) - Date.parse(run.startedAt)) / 1000 : undefined;

/**
 * 根据耗时切换精度，避免把毫秒级任务显示为零秒。
 * @param run - 当前行或详情弹窗对应的运行记录。
 * @returns 毫秒、秒或分秒组成的文本，缺少结束时间时显示破折号。
 */
export const duration = (run: Run): string => {
  const value = seconds(run);
  if (value === undefined) return '—';
  if (value < 1) return `${Math.round(value * 1000)} 毫秒`;
  return value < 60 ? `${+value.toFixed(1)} 秒` : `${Math.floor(value / 60)} 分 ${Math.floor(value % 60)} 秒`;
};

// 跳过的任务没有实际执行，成功率和已结束筛选都排除这类记录。
const isFinished = (run: Run): boolean => run.status === 'succeeded' || run.status === 'failed';

// 已结束筛选沿用统计卡片的口径，其他状态则逐项匹配。
const matchesStatus = (run: Run, status?: RunFilter['status']): boolean =>
  status === 'finished' ? isFinished(run) : !status || status === run.status;

// 未关联筛选检查智能体是否存在，指定成员时按计划上的原始 ID 匹配。
const matchesAgent = (row: RunRow, id?: string): boolean =>
  id === 'unlinked:' ? !row.agent : !id || (row.agent?.id ?? row.schedule?.agentId) === id;

/**
 * 同时应用详情跳转、图表下钻和列表中的筛选条件。
 * @param row - 已尝试关联计划和智能体的运行记录。
 * @param filter - 空条件不限制结果，日期包含首尾两天。
 * @returns 当前记录能否出现在结果列表中。
 */
export const matchRun = (row: RunRow, filter: RunFilter): boolean => {
  if (!matchesAgent(row, filter.agentId)) return false;
  if (filter.scheduleId && row.scheduleId !== filter.scheduleId) return false;
  if (!matchesStatus(row, filter.status)) return false;
  const date = dateKey(row.startedAt);
  return (!filter.from || date >= filter.from) && (!filter.until || date <= filter.until);
};

/**
 * 汇总一组运行记录，总数包含所有状态，成功率的分母只含成功和失败。
 * @param rows - 同一天或同一智能体的运行记录。
 * @returns 成功率按百分比、平均耗时按秒计算，分母为空时对应指标为 null。
 */
export const summarize = (rows: Run[]): Summary => {
  const finished = rows.filter(isFinished);
  const failures = finished.filter((run) => run.status === 'failed').length;
  const times = finished.map(seconds).filter((time) => time !== undefined);
  return {
    total: rows.length,
    success: finished.length ? (1 - failures / finished.length) * 100 : null,
    average: times.length ? times.reduce((sum, n) => sum + n, 0) / times.length : null,
    failures,
  };
};

/**
 * 将运行按开始日期归组，空白日期也占一个点，保证本期和上期的横坐标对齐。
 * @param rows - 运行明细，单日内保留输入顺序。
 * @param now - 统计截止日，可为历史回顾日期。
 * @param days - 包含截止日在内的自然日数量。
 * @returns 按日期从早到晚排列的每日统计及明细。
 */
export const dailyStats = (rows: RunRow[], now: Date, days: number): Day[] => {
  const groups = new Map<string, RunRow[]>();
  for (const row of rows) {
    const key = dateKey(row.startedAt);
    const group = groups.get(key);
    if (group) group.push(row);
    else groups.set(key, [row]);
  }
  return Array.from({ length: days }, (_, index) => {
    const date = dateKey(now, index - days + 1);
    const runs = groups.get(date) ?? [];
    return { date, runs, ...summarize(runs) };
  });
};
