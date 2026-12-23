/**
 * 飞书消息和执行步骤共用的时间与状态展示。
 * @author Codex
 * @date 2026-12-21
 */
import type { ActivityRun, ActivityStep } from '@/types/Activity';

export const STATUS_LABELS = {
  received: '已接收',
  running: '执行中',
  replying: '回传中',
  waiting: '等待确认',
  succeeded: '已完成',
  failed: '失败',
  cancelled: '已取消',
  interrupted: '已中断',
  handled: '已处理',
} satisfies Record<ActivityRun['status'], string>;

// 没有飞书回执的历史记录只能确认 Codex 的执行结果。
export const DELIVERY_LABELS = {
  sent: '已回传飞书',
  failed: '回传失败',
  pending: '待回传',
  unknown: '回传未确认',
} satisfies Record<ActivityRun['delivery'], string>;

const CLOCK = new Intl.DateTimeFormat('zh-CN', {
  hour: '2-digit',
  minute: '2-digit',
  second: '2-digit',
  hourCycle: 'h23',
});

/**
 * 显示时间线中的本地时刻。
 * @param iso - 快照中的带时区时间。
 * @returns 24 小时制时分秒。
 */
export const clock = (iso: string): string => CLOCK.format(new Date(iso));

// 只匹配页面可见的字段，已隐藏的差异不参与命中判断。
const matchesStep = (step: ActivityStep, matches: (value?: string) => boolean): boolean =>
  matches(step.text) ||
  matches(step.command) ||
  !!step.files?.some(
    (file) => matches(file.path) || matches(file.previousPath) || (!file.hidden && matches(file.diff)),
  );

/**
 * 筛选消息正文、进度描述或最终答复，并按接收时间倒序排列。
 * @param runs - 当前快照的完整记录，不在原数组上排序。
 * @param query - 搜索关键词。
 * @param status - 运行状态，空串表示不限制。
 * @returns 最近接收的匹配消息排在第一位。
 */
export const filterRuns = (runs: ActivityRun[], query: string, status: string): ActivityRun[] => {
  const keyword = query.trim().toLowerCase();
  // 用同一个关键词匹配消息、可见操作和最终回复，避免执行成功后无法再从步骤查找。
  const matches = (value?: string): boolean => !!value?.toLowerCase().includes(keyword);
  return runs
    .filter((run) => {
      if (status && status !== run.status) return false;
      return (
        !keyword ||
        matches(run.message) ||
        matches(run.reply) ||
        run.steps.some((step) => matchesStep(step, matches))
      );
    })
    .sort((a, b) => Date.parse(b.receivedAt) - Date.parse(a.receivedAt));
};

/**
 * 沿用工作台的状态标签颜色，原始状态名称仍单独显示。
 * @param status - 当前飞书记录的运行状态。
 * @returns 与共享标签对应的样式类。
 */
export const statusClass = (status: ActivityRun['status']): string => {
  if (status === 'handled' || status === 'succeeded') return 'status succeeded';
  if (status === 'failed' || status === 'interrupted') return 'status failed';
  if (status === 'cancelled') return 'status';
  return 'status running';
};
