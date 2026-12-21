import React from 'react';
import { Check, ChevronRight, Pause, Pencil, Play } from 'lucide-react';

import styles from './index.less';
import type { DialogProps } from './types';
import { localTime } from '@/utils/dashboard';
import type { Schedule } from '@/types/Dashboard';
import { Favorite, Modal, Status } from '@/components';

interface TaskDetailProps extends Pick<DialogProps, 'workspace' | 'open' | 'close' | 'history'> {
  task: Schedule;
}

// 定时任务详情
const TaskDetail: React.FC<TaskDetailProps> = ({ workspace, task, open, close, history }) => {
  const { data, isDemo, saved, toggle, save, simulate } = workspace;
  const agent = data.agents.find(item => item.id === task.agentId);
  const active = task.status === 'active';

  const changeStatus = (): void => {
    const updated: Schedule = { ...task, status: active ? 'paused' : 'active' };
    save(updated);
    open({ type: 'task', task: updated });
  };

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
      <button className="link" onClick={() => history({ scheduleId: task.id })}>
        查看运行记录 <ChevronRight size={15} />
      </button>
      {isDemo && (
        <footer className="actions">
          <button className="secondary" onClick={() => open({ type: 'editor', task })}><Pencil size={15} />编辑</button>
          <button className="secondary" onClick={changeStatus}>
            {active ? <Pause size={15} /> : <Check size={15} />}{active ? '暂停' : '启用'}
          </button>
          <button className="primary" disabled={!active} onClick={runTask}><Play size={15} />模拟运行</button>
        </footer>
      )}
    </Modal>
  );
};

export { TaskDetail };
