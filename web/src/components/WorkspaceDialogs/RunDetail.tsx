import React from 'react';
import { ChevronRight } from 'lucide-react';

import styles from './index.less';
import type { DialogProps } from './types';
import { Modal, Status } from '@/components';
import type { RunRow } from '@/types/Dashboard';
import { duration, localTime } from '@/utils/dashboard';

interface RunDetailProps extends Pick<DialogProps, 'open' | 'close'> {
  run: RunRow;
}

// 单次运行详情
const RunDetail: React.FC<RunDetailProps> = ({ run, open, close }) => {
  const { schedule } = run;

  return (
    <Modal title="运行详情" close={close}>
      <div className={styles.title}>
        <h2>{schedule?.name ?? '历史任务'}</h2>
        <Status value={run.status} />
      </div>
      <dl className={styles.details}>
        <dt>执行智能体</dt><dd>{run.agent?.name ?? '未关联'}</dd>
        <dt>开始时间</dt><dd>{localTime(run.startedAt, true)}</dd>
        <dt>结束时间</dt><dd>{run.completedAt ? localTime(run.completedAt, true) : '—'}</dd>
        <dt>执行耗时</dt><dd>{duration(run)}</dd>
        <dt>运行 ID</dt><dd>{run.id}</dd>
      </dl>
      {schedule && (
        <button className="link" onClick={() => open({ type: 'task', task: schedule })}>
          查看定时任务 <ChevronRight size={15} />
        </button>
      )}
    </Modal>
  );
};

export { RunDetail };
