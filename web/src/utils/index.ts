/**
 * 查询参数、标识符、日期和时长格式化。
 * @author Codex
 * @date 2026-12-21
 */
import { BEIJING_DATE_FORMAT } from '../constants/analysis';

/**
 * 读取页面查询参数。
 * @param search - 默认使用当前地址的查询串，也可传入带问号的字符串。
 * @returns 解码后的键值，同名参数只保留最后一个值。
 */
export const getUrlParams = (search: string = location.search): Record<string, string> =>
  Object.fromEntries(new URLSearchParams(search));

/** 生成带连字符的 GUID，用于标识浏览器中的任务和运行记录。 */
export const guid = (): string => crypto.randomUUID();

/** 获取北京时间今天的日期，格式为 YYYY-MM-DD。 */
export const beijingToday = (): string => BEIJING_DATE_FORMAT.format(Date.now());

/**
 * 将片段秒数格式化为分和秒。
 * @param value - 可含小数的秒数。
 * @returns 舍去不足一秒的部分，无效或负时长显示破折号。
 */
export const formatClipTime = (value: number | null): string => {
  if (value === null || !Number.isFinite(value) || value < 0) return '—';
  const seconds = Math.floor(value);
  return [Math.floor(seconds / 60), seconds % 60].map(part => String(part).padStart(2, '0')).join(':');
};

/**
 * 以 UTC 回读日期，排除 2 月 30 日等会自动进位的输入。
 * @param value - 从地址栏等外部来源取得的日期。
 * @returns 只有真实存在且符合 YYYY-MM-DD 的日期才返回 true。
 */
export const isCalendarDate = (value: unknown): value is string => {
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const timestamp = Date.parse(`${value}T00:00:00Z`);
  return Number.isFinite(timestamp) && new Date(timestamp).toISOString().slice(0, 10) === value;
};
