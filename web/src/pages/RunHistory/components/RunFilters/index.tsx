/**
 * 运行记录的智能体、任务、状态和日期筛选。
 * @author Codex
 * @date 2026-12-21
 */
import React from 'react';

import styles from '../../index.less';
import { Select } from '@/components';
import type { RunFiltersProps } from './types';
import { statusNames } from '@/utils/dashboard';
import { RUN_STATUSES } from '@/utils/history-query';

/**
 * 展示当前筛选范围，允许单独查询已经无法关联到智能体的历史任务。
 *
 * @param props - 当前团队和任务列表、已生效的条件以及更新和重置回调。
 * @returns 随传入条件变化的筛选栏。
 */
const RunFilters: React.FC<RunFiltersProps> = ({ agents, schedules, filter, update, reset }) => {
  // 只传回地址栏解析器支持的状态，选择「全部状态」时移除该条件。
  const changeStatus = (value: string): void => {
    update({ status: RUN_STATUSES.find(key => key === value) });
  };

  return (
    <div className={styles.filters} role="group" aria-label="运行记录筛选">
      <Select aria-label="执行智能体" value={filter.agentId ?? ''} onChange={e => update({ agentId: e.target.value })}>
        <option value="">全部智能体</option>
        {agents.map(agent => <option key={agent.id} value={agent.id}>{agent.name}</option>)}
        <option value="unlinked:">未关联</option>
      </Select>
      <Select aria-label="任务名称" value={filter.scheduleId ?? ''} onChange={e => update({ scheduleId: e.target.value })}>
        <option value="">全部任务</option>
        {schedules.map(task => <option key={task.id} value={task.id}>{task.name}</option>)}
      </Select>
      <Select aria-label="运行状态" value={filter.status ?? ''} onChange={e => changeStatus(e.target.value)}>
        <option value="">全部状态</option>
        {RUN_STATUSES.map(key => <option value={key} key={key}>{statusNames[key]}</option>)}
      </Select>
      <div className={styles.dateFilter}>
        <input type="date" aria-label="开始日期" value={filter.from ?? ''} max={filter.until}
          onChange={e => update({ from: e.target.value })} />
        <span>至</span>
        <input type="date" aria-label="结束日期" value={filter.until ?? ''} min={filter.from}
          onChange={e => update({ until: e.target.value })} />
      </div>
      <button type="button" className="link" onClick={reset}>重置</button>
    </div>
  );
};

export default RunFilters;
