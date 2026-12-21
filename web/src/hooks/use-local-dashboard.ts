/**
 * 协调本地快照刷新与请求取消。
 * @author Codex
 * @date 2026-12-21
 */
import { useEffect, useState } from 'react';

import type { DashboardData } from '@/types/Dashboard';
import { getLocalDashboard } from '@/services/Dashboard';
import type { LocalDashboard } from '@/types/Dashboard/workspace';

/**
 * 进入本地模式或刷新时读取快照，演示模式不发送请求。
 * @param isDemo - 是否正在展示演示记录。
 * @param now - 手动刷新或跨日时更新的采样时间。
 * @returns 上次成功读取的快照、本次加载状态和错误提示。
 */
export const useLocalDashboard = (isDemo: boolean, now: Date): LocalDashboard => {
  const [local, setLocal] = useState<DashboardData>({ agents: [], schedules: [], runs: [] }); // 首次成功前展示空列表
  const [error, setError] = useState(''); // 加载失败后保留提示，直到下次成功
  const [isLoading, setLoading] = useState(false); // 本地请求进行中时禁用刷新按钮

  // 重新加载、切换数据源或卸载时取消旧请求，旧回包不能结束新请求的加载状态。
  useEffect(() => {
    if (isDemo) return;
    const controller = new AbortController();
    const { signal } = controller;

    // 失败时不清空已经显示的快照，也不向页面透传文件路径和原始错误。
    const load = async (): Promise<void> => {
      setLoading(true);
      try {
        const content = await getLocalDashboard(signal);
        if (signal.aborted) return;
        setLocal(content);
        setError('');
      } catch {
        if (!signal.aborted) setError('无法读取本地数据，请检查配置和运行文件，确认看板由 pnpm dashboard 启动。');
      } finally {
        if (!signal.aborted) setLoading(false);
      }
    };

    void load();
    return () => controller.abort();
  }, [isDemo, now]);

  return { local, loading: !isDemo && isLoading, error: isDemo ? '' : error };
};
