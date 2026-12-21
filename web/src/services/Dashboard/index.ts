import { client } from '@/services/client';
import type { DashboardData } from '@/types/Dashboard';

/** 静态部署可能为未知路径返回 HTML，不能将其当作有效看板数据。 */
export const getLocalDashboard = async (signal: AbortSignal): Promise<DashboardData> => {
  const { data } = await client.get<DashboardData>('/api/dashboard/local', { signal });
  if (!Array.isArray(data?.agents) || !Array.isArray(data.schedules) || !Array.isArray(data.runs)) {
    throw new Error('看板数据格式不正确');
  }
  return data;
};
