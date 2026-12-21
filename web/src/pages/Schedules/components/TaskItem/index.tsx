/**
 * 定时任务与收藏页共用的任务条目。
 * @author Codex
 * @date 2026-12-21
 */
import React from 'react';
import { ChevronRight, Clock3 } from 'lucide-react';

import styles from '../../index.less';
import type { TaskItemProps } from './types';
import { Avatar, Favorite, Status } from '@/components';

/**
 * 显示执行人、规则与任务状态。收藏和查看详情使用独立按钮，避免点击星标时打开弹窗。
 *
 * @param props - 当前任务、团队目录、收藏状态和操作回调。
 * @returns 可收藏、可查看详情的任务条目。
 */
const TaskItem: React.FC<TaskItemProps> = ({ task, agents, saved, toggle, open }) => {
  const index = agents.findIndex(agent => agent.id === task.agentId);

  return (
    <div className={styles.taskItem} role="group" aria-label={task.name}>
      <Favorite saved={saved} toggle={() => toggle(task.id)} />
      <button type="button" aria-haspopup="dialog" onClick={() => open(task)}>
        <strong>{task.name}</strong>
        <span className="agent-name"><Avatar index={index} size={26} />{agents[index]?.name ?? '未关联'}</span>
        <span className={styles.rule}><Clock3 size={14} />{task.rule}</span>
        <Status value={task.status} />
        <ChevronRight size={17} aria-hidden />
      </button>
    </div>
  );
};

export default TaskItem;
