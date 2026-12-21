/**
 * 从当前数据源计算工作台统计、可选日期和失败通知。
 * @author Codex
 * @date 2026-12-21
 */
import { useCallback, useEffect, useMemo, useState } from 'react';

import useDashboardModel from '@/models/dashboard';
import { dailyStats, dateKey, getRows } from '@/utils/dashboard';
import type { Source, Workspace } from '@/types/Dashboard/workspace';

export type { Source, Workspace };

// 两个连续的 30 天周期，用于同时绘制本期和上期曲线。
const HISTORY_DAYS = 60;
const ALERT_LIMIT = 8;

/**
 * 由布局挂载一次，所有页面共享同一份快照和选中的统计日期。
 * @returns 时间倒序的运行明细、每日统计、通知与工作空间操作。
 */
export const useDashboard = (): Workspace => {
  const [now, setNow] = useState(() => new Date()); // 采样时间，手动刷新或跨日时才更新
  const [selected, setSelected] = useState(''); // 空串表示按当前数据自动选日

  // 手动刷新立即推进采样时间，当前数据源决定重新取数还是生成演示记录。
  const refresh = useCallback((): void => setNow(new Date()), []);

  const { lastReadId, readAlert, setSource: changeSource, ...model } = useDashboardModel(now, refresh);

  const rows = useMemo(() => getRows(model.data), [model.data]);
  const today = dateKey(now);
  const dates = useMemo(() => [...new Set([today, ...rows.map(row => dateKey(row.startedAt))])], [today, rows]);
  // 最近七天没有记录时回顾上一次运行日，用户手动选择的日期始终优先。
  const latest = rows.length ? dateKey(rows[0].startedAt) : today;
  const date = selected || (latest < dateKey(now, -6) ? latest : today);
  const days = useMemo(() => dailyStats(rows, new Date(date + 'T12:00:00'), HISTORY_DAYS), [rows, date]);
  const alerts = useMemo(() => rows.filter(row => row.status === 'failed').slice(0, ALERT_LIMIT), [rows]);

  // 每分钟检查一次本地日期，同一天不重新取数；布局卸载后清理定时器。
  useEffect(() => {
    const timer = window.setInterval(() => {
      const current = new Date();
      setNow(last => dateKey(last) === dateKey(current) ? last : current);
    }, 60_000);
    return () => window.clearInterval(timer);
  }, []);

  // 切换数据源时，旧数据源的回顾日期未必仍然可选。
  const setSource = (next: Source): void => {
    setSelected('');
    changeSource(next);
  };

  return {
    ...model, rows, days, date, dates, setSource, setSelected, reviewing: date !== today,
    alerts, unread: !!alerts.length && alerts[0].id !== lastReadId,
    markRead: () => readAlert(alerts[0]?.id ?? ''),
  };
};
