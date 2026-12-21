import { useEffect, useMemo, useState } from 'react';

import { createDemo } from '@/mock/dashboard';
import { usePreference } from './use-preference';
import { useLocalDashboard } from './use-local-dashboard';
import { dailyStats, dateKey, getRows } from '@/utils/dashboard';
import type { Run, Schedule, DashboardData } from '@/types/Dashboard';

export type Source = 'demo' | 'local';

export const useDashboard = () => {
  const [now, setNow] = useState(() => new Date());
  const [selected, setSelected] = useState('');
  const [source, changeSource] = usePreference<Source>('source', 'demo');
  const [username, setUsername] = usePreference('username', 'KK');
  const [favorites, setFavorites] = usePreference<Record<Source, string[]>>('favorites', { demo: [], local: [] });
  const [read, setRead] = usePreference('read', { demo: '', local: '' });
  const [changes, setChanges] = usePreference<{ tasks: Schedule[]; runs: Run[] }>('changes', { tasks: [], runs: [] });

  const isDemo = source === 'demo';
  const { local, loading, error } = useLocalDashboard(isDemo, now);
  const data = useMemo<DashboardData>(() => {
    if (!isDemo) return local;
    const base = createDemo(now);
    const customized = new Set(changes.tasks.map(t => t.id));
    return {
      agents: base.agents,
      schedules: [...changes.tasks, ...base.schedules.filter(t => !customized.has(t.id))],
      runs: [...changes.runs, ...base.runs],
    };
  }, [isDemo, local, now, changes]);

  const rows = useMemo(() => getRows(data), [data]);
  const today = dateKey(now);
  const dates = useMemo(() => [...new Set([today, ...rows.map(r => dateKey(r.startedAt))])], [today, rows]);
  // 近七天没有记录时以最近一次运行日为起点，页面会明确标记历史回顾。
  const latest = rows.length ? dateKey(rows[0].startedAt) : today;
  const date = selected || (latest < dateKey(now, -6) ? latest : today);
  const days = useMemo(() => dailyStats(rows, new Date(date + 'T12:00:00'), 60), [rows, date]);
  const alerts = rows.filter(r => r.status === 'failed').slice(0, 8);

  useEffect(() => {
    const timer = window.setInterval(() => {
      const current = new Date();
      setNow(last => dateKey(last) === dateKey(current) ? last : current);
    }, 60000);
    return () => window.clearInterval(timer);
  }, []);

  const setSource = (next: Source): void => {
    setSelected('');
    changeSource(next);
  };

  const toggle = (id: string): void => {
    const saved = favorites[source];
    setFavorites({ ...favorites, [source]: saved.includes(id) ? saved.filter(s => s !== id) : [...saved, id] });
  };

  const save = (task: Schedule): void => {
    if (!isDemo) return;
    setChanges({ ...changes, tasks: [task, ...changes.tasks.filter(s => s.id !== task.id)] });
  };

  const simulate = (task: Schedule): Run => {
    const time = Date.now();
    const run: Run = {
      id: crypto.randomUUID(), scheduleId: task.id, status: 'succeeded',
      startedAt: new Date(time - 1200).toISOString(), completedAt: new Date(time).toISOString(),
    };
    if (isDemo) setChanges({ ...changes, runs: [run, ...changes.runs] });
    return run;
  };

  return {
    source, setSource, username, setUsername, data, rows, days, isDemo, save, simulate, toggle,
    date, dates, setSelected, reviewing: date !== today,
    alerts, unread: !!alerts.length && alerts[0].id !== read[source], saved: favorites[source],
    markRead: () => setRead({ ...read, [source]: alerts[0]?.id ?? '' }),
    refresh: () => setNow(new Date()), now, error, loading,
  };
};

export type Workspace = ReturnType<typeof useDashboard>;
