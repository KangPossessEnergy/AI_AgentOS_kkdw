import React from 'react';
import { Bell, ChevronRight } from 'lucide-react';

import styles from './index.less';
import type { DialogProps } from './types';
import { Empty, Modal } from '@/components';
import { localTime } from '@/utils/dashboard';
import type { RunRow } from '@/types/Dashboard';

interface AlertsProps extends Pick<DialogProps, 'open' | 'close'> {
  alerts: RunRow[];
}

// 运行通知
const AlertsDialog: React.FC<AlertsProps> = ({ alerts, open, close }) => (
  <Modal title="运行通知" close={close}>
    <p className="note">最近的失败记录</p>
    <div className={styles.options}>
      {alerts.map(run => (
        <button key={run.id} onClick={() => open({ type: 'run', run })}>
          <Bell size={16} />
          <strong>{run.schedule?.name ?? '历史任务'}</strong>
          <small>{localTime(run.startedAt)}</small>
          <ChevronRight size={16} />
        </button>
      ))}
      {!alerts.length && <Empty>暂无失败记录</Empty>}
    </div>
  </Modal>
);

export { AlertsDialog };
