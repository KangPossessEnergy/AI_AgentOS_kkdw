/**
 * 看板共享状态。浏览器只保存演示改动和个人偏好，本地运行记录只读。
 * @author Codex
 * @date 2026-12-21
 */
import { useCallback, useMemo } from 'react';

import { guid } from '@/utils';
import { createDemo } from '@/mock/dashboard';
import { usePreference } from '@/hooks/use-preference';
import type { Run, Schedule } from '@/types/Dashboard';
import { useLocalDashboard } from '@/hooks/use-local-dashboard';
import type { DashboardModel, DemoChanges, Source } from '@/types/Dashboard/workspace';

// 模拟一次已成功结束的运行，不调用调度接口
const simulatedRun = (scheduleId: string): Run => {
  const time = Date.now();
  return {
    id: guid(), scheduleId, status: 'succeeded',
    startedAt: new Date(time - 1200).toISOString(),
    completedAt: new Date(time).toISOString(),
  };
};

/**
 * 维护数据来源、收藏和通知已读位置。两个数据源的任务 ID 可能相同，按来源分开保存。
 * @param now - 本轮生成演示数据或读取本地记录的采样时间。
 * @param refresh - 由工作空间更新采样时间。
 * @returns 当前来源的计划、运行记录、偏好和操作方法。
 */
const useDashboardModel = (now: Date, refresh: () => void): DashboardModel => {
  const [source, setSource] = usePreference<Source>('source', 'demo'); // 首次访问展示演示数据
  const [username, setUsername] = usePreference('username', 'KK'); // 侧栏和问候语共用的名字
  const [favorites, setFavorites] = usePreference<Record<Source, string[]>>('favorites', { demo: [], local: [] }); // 收藏的任务 ID
  const [read, setRead] = usePreference('read', { demo: '', local: '' }); // 各来源上次查看的最新失败记录
  const [changes, setChanges] = usePreference<DemoChanges>('changes', { tasks: [], runs: [] }); // 编辑过的计划和模拟记录
  const isDemo = source === 'demo';
  const { local, loading, error } = useLocalDashboard(isDemo, now);

  // 编辑演示计划只需合并改动，无需重新生成过去 60 天的记录。
  const base = useMemo(() => isDemo ? createDemo(now) : null, [isDemo, now]);
  const data = useMemo(() => {
    if (!base) return local;
    const customized = new Set(changes.tasks.map(task => task.id));
    return {
      agents: base.agents,
      schedules: [...changes.tasks, ...base.schedules.filter(task => !customized.has(task.id))],
      runs: [...changes.runs, ...base.runs],
    };
  }, [base, local, changes]);

  // 连续点击时以最近一次收藏结果为准。
  const toggle = useCallback((id: string): void => {
    setFavorites(previous => {
      const saved = previous[source];
      const next = saved.includes(id) ? saved.filter(item => item !== id) : [...saved, id];
      return { ...previous, [source]: next };
    });
  }, [source, setFavorites]);

  // 同一计划只保留最新修改，其他计划及历史记录保持不变。
  const save = useCallback((task: Schedule): void => {
    if (isDemo) setChanges(old => ({ ...old, tasks: [task, ...old.tasks.filter(item => item.id !== task.id)] }));
  }, [isDemo, setChanges]);

  // 把模拟结果交给详情弹窗，只有演示模式会追加历史。
  const simulate = useCallback((task: Schedule): Run => {
    const run = simulatedRun(task.id);
    if (isDemo) setChanges(old => ({ ...old, runs: [run, ...old.runs] }));
    return run;
  }, [isDemo, setChanges]);

  return {
    data, source, setSource, isDemo, now, refresh, loading, error, username, setUsername,
    saved: favorites[source], toggle, save, simulate, lastReadId: read[source],
    readAlert: id => setRead(old => ({ ...old, [source]: id })),
  };
};

export default useDashboardModel;
