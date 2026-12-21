/**
 * 左侧选项提供单条消息摘要和最新运行状态。
 * @author Codex
 * @date 2026-12-21
 */
import React from 'react';
import { ChevronRight, History } from 'lucide-react';

import styles from './index.less';
import type { EntryProps } from './types';
import { localTime } from '@/utils/dashboard';
import { statusClass, STATUS_LABELS } from '../../utils/activity';

/**
 * 消息预览最多两行，阅读完整消息时通过记录标识锁定右侧内容。
 * @param props - 单次运行、是否选中以及查看详情的操作。
 * @returns 可用键盘选择的飞书消息摘要。
 */
const Entry: React.FC<EntryProps> = ({ run, active, select }) => (
  <li>
    <button type="button" aria-pressed={active} onClick={() => select(run.id)} className={styles.entry}>
      <span className={styles.meta}>
        <span className={statusClass(run.status)}>{STATUS_LABELS[run.status]}</span>
        <time dateTime={run.receivedAt}>{localTime(run.receivedAt)}</time>
        {run.source === 'history' && <History size={14} aria-label="历史回填" />}
      </span>
      <span className={styles.preview}>{run.message || '（空消息）'}</span>
      <ChevronRight className={styles.arrow} size={16} aria-hidden />
    </button>
  </li>
);

export default Entry;
