/**
 * 将实时快照、搜索条件和地址栏中固定的运行记录关联起来。
 * @author Codex
 * @date 2026-12-21
 */
import { useSearchParams } from 'umi';
import { useMemo, useState } from 'react';

import { filterRuns } from '../utils/activity';
import type { ActivityRun } from '@/types/Activity';
import type { RunFeedProps } from '../components/RunFeed/types';

/**
 * 初次打开默认跟随最新记录，手动选择或通过链接直达后固定在指定记录上。
 * @param runs - 本机返回的记录，首次同步完成前为空。
 * @returns 受控列表参数，只有运行标识进入地址栏，搜索词留在当前页面。
 */
export const useRunFeed = (runs: ActivityRun[] = []): RunFeedProps => {
  const [query, setQuery] = useState(''); // 搜索消息、步骤和回复的关键词
  const [status, setStatus] = useState(''); // 空串匹配全部状态
  const [params, setParams] = useSearchParams();
  const rows = useMemo(() => filterRuns(runs, query, status), [runs, query, status]);

  const index = rows.findIndex((run) => run.id === params.get('run'));
  const selected = rows[index < 0 ? 0 : index];

  // 筛选条件由用户主动改变时回到匹配结果的首条，推送更新时仍保留当前选择。
  const follow = (): void => {
    if (params.has('run')) setParams({}, { replace: true });
  };

  return {
    rows,
    selected,
    query,
    status,
    pinned: index >= 0,
    newer: Math.max(0, index),
    select: (id) => setParams({ run: id }, { replace: true }),
    follow,
    search: (keyword) => {
      setQuery(keyword);
      follow();
    },
    filter: (value) => {
      setStatus(value);
      follow();
    },
  };
};
