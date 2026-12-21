import type { RunFilter } from '@/types/Dashboard';

const statuses = ['running', 'succeeded', 'failed', 'skipped', 'finished'] as const;

export const readHistoryQuery = (params: URLSearchParams): { filter: RunFilter; page: number } => {
  const page = Number(params.get('page'));
  const day = (key: string): string | undefined => {
    const value = params.get(key);
    return value && /^\d{4}-\d{2}-\d{2}$/.test(value) ? value : undefined;
  };
  return {
    page: Number.isSafeInteger(page) && page > 0 ? page - 1 : 0,
    filter: {
      from: day('from'),
      until: day('until'),
      status: statuses.find(status => status === params.get('status')),
      scheduleId: params.get('scheduleId') || undefined,
      agentId: params.get('agentId') || undefined,
    },
  };
};

/** 列表内部从第 0 页开始，分享的链接从第 1 页开始。 */
export const historyQuery = (filter: RunFilter, page = 0): URLSearchParams => {
  const query = new URLSearchParams();
  Object.entries(filter).forEach(([key, value]) => {
    if (value) query.set(key, value);
  });
  if (page > 0) query.set('page', String(page + 1));
  return query;
};
