/**
 * 选中记录的完整内容及实际回传情况。
 * @author Codex
 * @date 2026-12-21
 */
import React from 'react';
import { MessageSquareText } from 'lucide-react';

import Reply from './Reply';
import Timeline from './Timeline';
import styles from './index.less';
import type { RunDetailProps } from './types';
import { localTime } from '@/utils/dashboard';
import { statusClass, STATUS_LABELS } from '../../utils/activity';

/**
 * 分开呈现消息、公开步骤和回复。历史快照中的时间来自 Codex 启动事件。
 * @param props - 当前正在查看的运行及其更新状态。
 * @returns 可滚动的只读详情，内容以纯文本呈现。
 */
const RunDetail: React.FC<RunDetailProps> = ({ run, live }) => (
  <article className={`panel ${styles.detail}`} aria-label="消息详情" tabIndex={0}>
    <section className={styles.message}>
      <header>
        <MessageSquareText size={18} aria-hidden />
        <h2>飞书消息</h2>
        <time dateTime={run.receivedAt}>
          {run.source === 'history' ? '历史回填 · Codex 开始于 ' : '接收于 '}
          {localTime(run.receivedAt, true)}
        </time>
        <span role="status" className={statusClass(run.status)}>
          {STATUS_LABELS[run.status]}
        </span>
      </header>
      <div>{run.message || '（空消息）'}</div>
    </section>
    {/* 有回复时先展示飞书结果，避免长任务的命令和补丁把回复挤到页面底部。 */}
    {run.reply && <Reply run={run} live={live} />}
    <Timeline run={run} live={live} />
    {!run.reply && <Reply run={run} live={live} />}
  </article>
);

export default RunDetail;
