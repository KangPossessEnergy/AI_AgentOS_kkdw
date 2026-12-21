/**
 * 在浏览器地址和运行记录筛选之间转换，支持刷新和前进后退。
 * @author Codex
 * @date 2026-12-21
 */
import { isCalendarDate } from './index';
import type { RunFilter } from '@/types/Dashboard';

// 筛选菜单和地址解析使用同一份枚举，finished 只包括成功和失败。
export const RUN_STATUSES = ['running', 'succeeded', 'failed', 'skipped', 'finished'] as const;

// 列表内部页码从零开始
interface HistoryQuery {
  filter: RunFilter;
  page: number;
}

/**
 * 读取可分享的筛选条件，无效日期和未知状态按未选择处理。
 * @param params - 历史记录页面的查询参数。
 * @returns 筛选条件和页码。无效页码回到第一页。
 */
export const readHistoryQuery = (params: URLSearchParams): HistoryQuery => {
  const page = Number(params.get('page'));

  // 排除 2 月 30 日等能匹配格式但不存在的日期。
  const day = (key: string): string | undefined => {
    const value = params.get(key);
    return isCalendarDate(value) ? value : undefined;
  };

  return {
    page: Number.isSafeInteger(page) && page > 0 ? page - 1 : 0,
    filter: {
      from: day('from'),
      until: day('until'),
      status: RUN_STATUSES.find(status => status === params.get('status')),
      scheduleId: params.get('scheduleId') || undefined,
      agentId: params.get('agentId') || undefined,
    },
  };
};

/**
 * 生成历史记录地址使用的查询参数。
 * @param filter - 来自列表、统计卡片或详情页的筛选条件。
 * @param page - 从零开始的页码，重新筛选时默认为首页。
 * @returns 省略空条件和首页，后续页码从 2 开始。
 */
export const historyQuery = (filter: RunFilter, page: number = 0): URLSearchParams => {
  const query = new URLSearchParams();
  Object.entries(filter).forEach(([key, value]) => {
    if (value) query.set(key, value);
  });
  if (page > 0) query.set('page', String(page + 1));
  return query;
};
