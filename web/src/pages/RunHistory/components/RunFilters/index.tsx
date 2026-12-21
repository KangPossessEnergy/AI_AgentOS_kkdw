/**
 * 运行记录的智能体、任务、状态和日期筛选。
 * @author Codex
 * @date 2026-12-21
 */
import React from 'react';

import styles from '../../index.less';
import { Select } from '@/components';
import type { RunFiltersProps } from './types';
import { FEISHU_TASK } from '@/utils/activity';
import { statusNames } from '@/utils/dashboard';
import { RUN_STATUSES } from '@/utils/history-query';

/**
 * 展示当前团队和计划，只有本地模式提供 developer1 的飞书消息选项。
 * @param props - 当前数据源的目录、筛选条件及更新回调。
 * @returns 智能体和任务下拉框，任务已移除的记录可通过未关联选项查询。
 */
const TaskFilters: React.FC<Omit<RunFiltersProps, 'reset'>> = ({
  agents,
  schedules,
  includeActivity,
  filter,
  update,
}) => (
  <>
    <Select
      aria-label="执行智能体"
      value={filter.agentId ?? ''}
      onChange={(e) => update({ agentId: e.target.value })}
    >
      <option value="">全部智能体</option>
      {agents.map((agent) => (
        <option key={agent.id} value={agent.id}>
          {agent.name}
        </option>
      ))}
      <option value="unlinked:">未关联</option>
    </Select>
    <Select
      aria-label="任务名称"
      value={filter.scheduleId ?? ''}
      onChange={(e) => update({ scheduleId: e.target.value })}
    >
      <option value="">全部任务</option>
      {includeActivity && <option value={FEISHU_TASK}>飞书消息 · developer1</option>}
      {schedules.map((task) => (
        <option key={task.id} value={task.id}>
          {task.name}
        </option>
      ))}
    </Select>
  </>
);

/**
 * 以已选择的一端限制另一端的可选日期，允许只指定开始或结束日期。
 * @param props - 当前日期范围与单个条件的更新回调。
 * @returns 包含首尾两天的日期选择区。
 */
const DateRange: React.FC<Pick<RunFiltersProps, 'filter' | 'update'>> = ({ filter, update }) => (
  <div className={styles.dateFilter}>
    <input
      type="date"
      aria-label="开始日期"
      value={filter.from ?? ''}
      max={filter.until}
      onChange={(e) => update({ from: e.target.value })}
    />
    <span>至</span>
    <input
      type="date"
      aria-label="结束日期"
      value={filter.until ?? ''}
      min={filter.from}
      onChange={(e) => update({ until: e.target.value })}
    />
  </div>
);

/**
 * 展示当前筛选范围，允许单独查询已经无法关联到智能体的历史任务。
 *
 * @param props - 当前团队和任务列表、已生效的条件以及更新和重置回调。
 * @returns 随传入条件变化的筛选栏。
 */
const RunFilters: React.FC<RunFiltersProps> = ({
  agents,
  schedules,
  includeActivity,
  filter,
  update,
  reset,
}) => {
  // 只传回地址栏解析器支持的状态，选择「全部状态」时移除该条件。
  const changeStatus = (value: string): void => {
    update({ status: RUN_STATUSES.find((key) => key === value) });
  };

  return (
    <div className={styles.filters} role="group" aria-label="运行记录筛选">
      <TaskFilters
        agents={agents}
        schedules={schedules}
        includeActivity={includeActivity}
        filter={filter}
        update={update}
      />
      <Select
        aria-label="运行状态"
        value={filter.status ?? ''}
        onChange={(e) => changeStatus(e.target.value)}
      >
        <option value="">全部状态</option>
        {RUN_STATUSES.map((key) => (
          <option value={key} key={key}>
            {statusNames[key]}
          </option>
        ))}
      </Select>
      <DateRange filter={filter} update={update} />
      <button type="button" className="link" onClick={reset}>
        重置
      </button>
    </div>
  );
};

export default RunFilters;
