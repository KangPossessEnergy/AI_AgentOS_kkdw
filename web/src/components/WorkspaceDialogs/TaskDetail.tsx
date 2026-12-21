/**
 * 任务状态、收藏和模拟执行。
 * @author Codex
 * @date 2026-12-21
 */
import React from 'react';
import { Check, ChevronRight, Pause, Pencil, Play } from 'lucide-react';

import styles from './index.less';
import { localTime } from '@/utils/dashboard';
import type { TaskDetailProps } from './types';
import type { Schedule } from '@/types/Dashboard';
import { Favorite, Modal, Status } from '@/components';

/**
 * 展示计划和执行人，收藏对两种数据源都生效，只有演示空间显示修改入口。
 *
 * @param props - 当前计划、工作区操作和运行历史入口。
 * @returns 任务摘要和当前空间可用的操作。
 */
const TaskDetail: React.FC<TaskDetailProps> = ({ workspace, task, open, close, history }) => {
  const { data, isDemo, saved, toggle, save, simulate } = workspace;
  const agent = data.agents.find(item => item.id === task.agentId);
  const active = task.status === 'active';

  // 保存后把详情里的任务快照一起更新，不用等用户关闭重开。
  const changeStatus = (): void => {
    const updated: Schedule = { ...task, status: active ? 'paused' : 'active' };
    save(updated);
    open({ type: 'task', task: updated });
  };

  // 新记录还没进入列表，先带上任务和执行人供运行详情展示。
  const runTask = (): void => {
    open({ type: 'run', run: { ...simulate(task), schedule: task, agent } });
  };

  return (
    <Modal title="任务详情" close={close}>
      <div className={styles.title}>
        <h2>{task.name}</h2>
        <Favorite saved={saved.includes(task.id)} toggle={() => toggle(task.id)} />
      </div>
      <dl className={styles.details}>
        <dt>任务状态</dt><dd><Status value={task.status} /></dd>
        <dt>执行智能体</dt><dd>{agent?.name ?? '未关联'}</dd>
        <dt>执行频率</dt><dd>{task.rule}</dd>
        {active && task.nextRunAt && <><dt>计划时间</dt><dd>{localTime(task.nextRunAt, true)}</dd></>}
      </dl>
      <button type="button" className="link" onClick={() => history({ scheduleId: task.id })}>
        查看运行记录 <ChevronRight size={15} />
      </button>
      {isDemo && (
        <footer className="actions">
          <button type="button" className="secondary" onClick={() => open({ type: 'editor', task })}><Pencil size={15} />编辑</button>
          <button type="button" className="secondary" onClick={changeStatus}>
            {active ? <Pause size={15} /> : <Check size={15} />}{active ? '暂停' : '启用'}
          </button>
          <button type="button" className="primary" disabled={!active} onClick={runTask}><Play size={15} />模拟运行</button>
        </footer>
      )}
    </Modal>
  );
};

export default TaskDetail;
