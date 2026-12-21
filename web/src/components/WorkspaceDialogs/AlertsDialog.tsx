/**
 * 工作区最近的失败提醒。
 * @author Codex
 * @date 2026-12-21
 */
import React from 'react';
import { Bell, ChevronRight } from 'lucide-react';

import styles from './index.less';
import type { AlertsProps } from './types';
import { Empty, Modal } from '@/components';
import { localTime } from '@/utils/dashboard';

/**
 * 按工作区提供的顺序展示失败记录，点击一项查看当次运行详情。
 *
 * @param props - 已筛选的失败记录、详情与关闭回调。
 * @returns 通知列表或空状态。
 */
const AlertsDialog: React.FC<AlertsProps> = ({ alerts, open, close }) => (
  <Modal title="运行通知" close={close}>
    <p className="note">最近的失败记录</p>
    <div className={styles.options}>
      {alerts.map((run) => (
        <button type="button" key={run.id} onClick={() => open({ type: 'run', run })}>
          <Bell size={16} />
          <strong>{run.activityTitle ?? run.schedule?.name ?? '历史任务'}</strong>
          <small>{localTime(run.startedAt)}</small>
          <ChevronRight size={16} />
        </button>
      ))}
      {!alerts.length && <Empty>暂无失败记录</Empty>}
    </div>
  </Modal>
);

export default AlertsDialog;
