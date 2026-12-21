import { useEffect, useState } from 'react';

import type { DashboardData } from '@/types/Dashboard';
import { getLocalDashboard } from '@/services/Dashboard';

export const useLocalDashboard = (isDemo: boolean, now: Date) => {
  const [local, setLocal] = useState<DashboardData>({ agents: [], schedules: [], runs: [] });
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (isDemo) return;
    const controller = new AbortController();
    const load = async (): Promise<void> => {
      setLoading(true);
      try {
        const content = await getLocalDashboard(controller.signal);
        if (!controller.signal.aborted) {
          setLocal(content);
          setError('');
        }
      } catch {
        if (!controller.signal.aborted) setError('无法读取本地数据，请检查配置和运行文件，确认看板由 pnpm dashboard 启动。');
      } finally {
        if (!controller.signal.aborted) setLoading(false);
      }
    };
    void load();
    return () => controller.abort();
  }, [isDemo, now]);

  return { local, loading, error: isDemo ? '' : error };
};
