/**
 * 本地看板只读接口，开发和构建预览使用相同的响应格式。
 * @author Codex
 * @date 2026-12-21
 */
import { get } from '@/utils/http';
import type { DashboardData } from '@/types/Dashboard';

/**
 * 读取本机服务筛选过的团队、定时任务和运行记录。接口没有业务码，先检查标志字段，再确认三组列表齐全。
 * @param signal - 切换数据源、刷新或离开工作空间时用于取消本次请求。
 * @returns 看板快照。这里校验列表结构，记录字段由本机服务读取文件时校验。
 * @throws 请求失败、被取消、静态站点返回 HTML 或缺少列表时拒绝本次加载。
 */
export const getLocalDashboard = async (signal: AbortSignal): Promise<DashboardData> => {
  const { data } = await get<DashboardData>('/api/dashboard/local', undefined, {
    signal,
    allowMissingCodeWith: 'agents',
  });
  if (!Array.isArray(data?.agents) || !Array.isArray(data.schedules) || !Array.isArray(data.runs)) {
    throw new Error('看板数据格式不正确');
  }
  return data;
};
