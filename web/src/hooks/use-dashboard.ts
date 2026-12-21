/**
 * 从当前数据源计算工作台统计、可选日期和失败通知。
 * @author Codex
 * @date 2026-12-21
 */
import { useCallback, useEffect, useMemo, useState } from 'react';

import { workspaceRows } from '@/utils/activity';
import useDashboardModel from '@/models/dashboard';
import { dailyStats, dateKey } from '@/utils/dashboard';
import { useActivityStream } from './use-activity-stream';
import type { Source, Workspace } from '@/types/Dashboard/workspace';

export type { Source, Workspace };

// 两个连续的 30 天周期，用于同时绘制本期和上期曲线。
const HISTORY_DAYS = 60;
const ALERT_LIMIT = 8;

/** 手动刷新和跨日都更新采样时间，飞书的后台推送不会重新载入计划。 */
const useSnapshotTime = (): Pick<Workspace, 'now' | 'refresh'> => {
  const [now, setNow] = useState(() => new Date()); // 采样时间，手动刷新或跨日时才更新
  // 手动刷新立即推进采样时间，当前数据源决定重新取数还是生成演示记录。
  const refresh = useCallback((): void => setNow(new Date()), []);

  // 每分钟检查一次本地日期，同一天不重新取数；布局卸载后清理定时器。
  useEffect(() => {
    const timer = window.setInterval(() => {
      const current = new Date();
      setNow((last) => (dateKey(last) === dateKey(current) ? last : current));
    }, 60_000);
    return () => window.clearInterval(timer);
  }, []);

  return { now, refresh };
};

/**
 * 由布局挂载一次，所有页面共享同一份快照和选中的统计日期。
 * @param showActivity - 用户主动进入飞书实况页时，即使默认工作空间为演示也订阅本机数据。
 * @returns 时间倒序的运行明细、每日统计、通知与工作空间操作。
 */
export const useDashboard = (showActivity: boolean = false): Workspace => {
  const [selected, setSelected] = useState(''); // 空串表示按当前数据自动选日

  const { now, refresh } = useSnapshotTime();
  const { lastReadId, readAlert, setSource: changeSource, ...model } = useDashboardModel(now, refresh);

  const activity = useActivityStream(showActivity || !model.isDemo);
  // 专页可以独立打开，演示空间的统计和消息永远分开。
  const liveRuns = model.isDemo ? undefined : activity.snapshot?.runs;
  const rows = useMemo(() => workspaceRows(model.data, liveRuns), [model.data, liveRuns]);
  const today = dateKey(now);
  const dates = useMemo(
    () => [...new Set([today, ...rows.map((row) => dateKey(row.startedAt))])],
    [today, rows],
  );
  // 最近七天没有记录时回顾上一次运行日，用户手动选择的日期始终优先。
  const latest = rows.length ? dateKey(rows[0].startedAt) : today;
  const date = selected || (latest < dateKey(now, -6) ? latest : today);
  const days = useMemo(() => dailyStats(rows, new Date(date + 'T12:00:00'), HISTORY_DAYS), [rows, date]);
  const alerts = useMemo(() => rows.filter((row) => row.status === 'failed').slice(0, ALERT_LIMIT), [rows]);

  // 切换数据源时，旧数据源的回顾日期未必仍然可选。
  const setSource = (next: Source): void => {
    setSelected('');
    changeSource(next);
  };

  return {
    ...model,
    activity,
    rows,
    days,
    date,
    dates,
    setSource,
    setSelected,
    reviewing: date !== today,
    alerts,
    unread: !!alerts.length && alerts[0].id !== lastReadId,
    markRead: () => readAlert(alerts[0]?.id ?? ''),
  };
};
