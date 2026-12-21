/**
 * 单次运行的时间、耗时和任务来源。
 * @author Codex
 * @date 2026-12-21
 */
import React from 'react';
import { ChevronRight } from 'lucide-react';

import styles from './index.less';
import { Modal, Status } from '@/components';
import type { RunDetailProps } from './types';
import { duration, localTime } from '@/utils/dashboard';

/**
 * 展示单次执行的状态和时间，只有关联任务仍存在时才提供详情入口。
 *
 * @param props - 运行记录和弹窗操作。
 * @returns 运行明细，尚无结束时间时显示破折号。
 */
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
        <button type="button" className="link" onClick={() => open({ type: 'task', task: schedule })}>
          查看定时任务 <ChevronRight size={15} />
        </button>
      )}
    </Modal>
  );
};

export default RunDetail;
