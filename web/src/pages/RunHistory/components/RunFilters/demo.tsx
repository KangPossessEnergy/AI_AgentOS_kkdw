/**
 * 离线演示如何合并运行记录的筛选条件，不修改浏览器地址。
 * @author Codex
 * @date 2026-12-21
 */
import React, { useState } from 'react';

import RunFilters from './index';
import { historyQuery } from '@/utils/history-query';
import type { RunFilter, Schedule } from '@/types/Dashboard';

const AGENT = { id: 'demo-agent', name: '开发工程师', engine: 'Codex' };
const TASK: Schedule = {
  id: 'demo-task', name: '服务端日志巡检', agentId: AGENT.id, rule: '每 30 分钟', status: 'active',
};

/**
 * 改动任意筛选项后展示对应查询参数，点击重置清空全部条件。
 *
 * @returns 可操作的筛选栏和本次查询参数。
 */
const RunFiltersDemo: React.FC = () => {
  const [filter, setFilter] = useState<RunFilter>({}); // 初始展示全部记录

  return (
    <>
      <RunFilters agents={[AGENT]} schedules={[TASK]} filter={filter}
        update={change => setFilter(previous => ({ ...previous, ...change }))} reset={() => setFilter({})} />
      <output>{historyQuery(filter).toString() || '全部记录'}</output>
    </>
  );
};

export default RunFiltersDemo;
