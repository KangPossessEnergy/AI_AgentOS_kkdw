/**
 * 统一工作台和历史页中运行状态、开始时间与耗时的展示方式。
 * @author Codex
 * @date 2026-12-21
 */
import React, { useMemo } from 'react';
import { ChevronRight } from 'lucide-react';
import { ProTable, type ProColumns } from '@ant-design/pro-components';

import styles from './index.less';
import type { RunTableProps } from './types';
import { Avatar, Empty, Status } from '@/components';
import type { Agent, RunRow } from '@/types/Dashboard';
import { duration, localTime } from '@/utils/dashboard';

/**
 * 按团队顺序匹配头像。任务已删除时仍保留历史记录，允许从任务编号打开详情。
 *
 * @param agents - 当前数据源中的智能体列表。
 * @returns 两个页面共用的运行记录列。
 */
const getRunColumns = (agents: Agent[]): ProColumns<RunRow>[] => {
  const avatarIndex = new Map(agents.map((agent, index) => [agent.id, index]));
  return [
    {
      title: '任务名称', dataIndex: 'scheduleId', className: styles.taskCell,
      render: (_, row) => (
        <button type="button" className={styles.rowTitle} aria-haspopup="dialog">
          {row.schedule?.name ?? '历史任务 · ' + row.scheduleId}
        </button>
      ),
    },
    {
      title: '执行智能体', dataIndex: 'agent', className: styles.agentCell,
      render: (_, row) => (
        <span className="agent-name">
          <Avatar index={avatarIndex.get(row.agent?.id ?? '') ?? -1} size={26} />
          {row.agent?.name ?? '未关联'}
        </span>
      ),
    },
    {
      title: '运行状态', dataIndex: 'status', className: styles.statusCell,
      render: (_, row) => <Status value={row.status} />,
    },
    {
      title: '开始时间', dataIndex: 'startedAt', className: styles.timeCell,
      render: (_, row) => localTime(row.startedAt),
    },
    { title: '耗时', dataIndex: 'completedAt', className: styles.durationCell, render: (_, row) => duration(row) },
    {
      title: <span className={styles.accessibleTitle}>详情</span>, key: 'detail', className: styles.detailCell,
      render: () => <ChevronRight size={16} aria-hidden />,
    },
  ];
};

/**
 * 展示传入的运行记录。任务名按钮的键盘点击会冒泡到行，详情只打开一次。
 *
 * @param props - 当前团队、可见记录及打开单次运行详情的回调。
 * @returns 使用页面筛选和分页结果的只读表格。
 */
const RunTable: React.FC<RunTableProps> = ({ rows, agents, open }) => {
  const columns = useMemo(() => getRunColumns(agents), [agents]);

  return (
    <ProTable<RunRow>
      className={styles.runsTable}
      rowKey="id"
      size="large"
      columns={columns}
      dataSource={rows}
      search={false}
      pagination={false}
      toolBarRender={false}
      options={false}
      onRow={row => ({ onClick: () => open(row) })}
      locale={{ emptyText: <Empty>暂无符合条件的运行记录</Empty> }}
    />
  );
};

export default RunTable;
