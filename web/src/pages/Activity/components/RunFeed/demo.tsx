/**
 * 在 Umi 路由中演示按状态搜索和固定历史记录。
 * @author Codex
 * @date 2026-12-21
 */
import React from 'react';

import RunFeed from './index';
import { DEMO_RUN } from '../demo-data';
import type { ActivityRun } from '@/types/Activity';
import { useRunFeed } from '../../hooks/use-run-feed';

const SAMPLE: ActivityRun[] = [
  DEMO_RUN,
  {
    id: '60000000-0000-4000-8000-000000000002',
    receivedAt: '2026-12-21T05:00:00.000Z',
    status: 'running',
    delivery: 'pending',
    source: 'live',
    message: '检查异常日志',
    steps: [],
  },
];

/** 列表仅使用示例数据，点击后把选中的记录编号写入当前页面查询参数。 */
const RunFeedDemo: React.FC = () => {
  const feed = useRunFeed(SAMPLE);
  return <RunFeed {...feed} />;
};

export default RunFeedDemo;
