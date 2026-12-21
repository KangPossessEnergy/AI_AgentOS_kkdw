/**
 * 智能体团队的任务数量、运行总数和成功率概览。
 * @author Codex
 * @date 2026-12-21
 */
import React, { useMemo } from 'react';
import { ChevronRight } from 'lucide-react';

import styles from './index.less';
import { Avatar, Empty } from '@/components';
import { summarize } from '@/utils/dashboard';
import { useWorkspace } from '@/hooks/use-workspace';
import type { Agent, RunRow, Schedule, Summary } from '@/types/Dashboard';

// 任务数量包含所有计划状态，运行统计与工作台使用相同的成功率口径。
interface AgentSummary {
  agent: Agent;
  taskCount: number;
  stats: Summary;
}

/**
 * 将现存任务和可关联的运行分别归到智能体，避免按团队人数反复扫描所有记录。
 *
 * @param agents - 当前团队，保留侧栏中的展示顺序。
 * @param schedules - 当前数据源的全部定时任务。
 * @param rows - 完整运行记录，不受工作台回顾日期影响。
 * @returns 按团队顺序排列的统计数据，未执行过任务的成员也会显示。
 */
const getAgentSummaries = (agents: Agent[], schedules: Schedule[], rows: RunRow[]): AgentSummary[] => {
  const taskCounts = new Map<string, number>();
  const groupedRuns = new Map<string, RunRow[]>();
  for (const { agentId } of schedules) taskCounts.set(agentId, (taskCounts.get(agentId) ?? 0) + 1);
  for (const row of rows) {
    if (!row.agent) continue;
    const group = groupedRuns.get(row.agent.id);
    if (group) group.push(row);
    else groupedRuns.set(row.agent.id, [row]);
  }

  return agents.map(agent => ({
    agent,
    taskCount: taskCounts.get(agent.id) ?? 0,
    stats: summarize(groupedRuns.get(agent.id) ?? []),
  }));
};

/**
 * 展示智能体团队。点击成员卡片时由工作空间打开对应的详情。
 *
 * @returns 各成员的累计统计卡片，或团队为空时的提示。
 */
const Agents: React.FC = () => {
  const { workspace: { data, rows }, openAgent } = useWorkspace();
  const summaries = useMemo(() => getAgentSummaries(data.agents, data.schedules, rows), [data.agents, data.schedules, rows]);

  return (
    <section className={styles.team}>
      {summaries.map(({ agent, taskCount, stats }, index) => (
        <button type="button" className={`panel ${styles.agentCard}`} key={agent.id}
          aria-haspopup="dialog" onClick={() => openAgent(agent)}>
          <div className="agent-summary">
            <Avatar index={index} size={50} />
            <div><h2>{agent.name}</h2><span>{agent.engine}</span></div>
            <ChevronRight size={18} aria-hidden />
          </div>
          <div className={styles.miniStats}>
            <span>定时任务<b>{taskCount}</b></span>
            <span>累计运行<b>{stats.total}</b></span>
            <span>成功率<b>{stats.success === null ? '—' : stats.success.toFixed(1) + '%'}</b></span>
          </div>
        </button>
      ))}
      {!summaries.length && <Empty>暂无智能体</Empty>}
    </section>
  );
};

export default Agents;
