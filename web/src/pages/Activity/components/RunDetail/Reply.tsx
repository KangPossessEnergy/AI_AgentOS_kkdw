/**
 * 展示本轮确认事项、取消说明或最终回复，单独核对飞书回传情况。
 * @author Codex
 * @date 2026-12-21
 */
import React from 'react';

import styles from './index.less';
import CopyButton from './CopyButton';
import type { RunDetailProps } from './types';
import { DELIVERY_LABELS } from '../../utils/activity';

// 尚未生成回答时根据执行状态给出当前阶段。
const pendingText = ({ run, live }: RunDetailProps): string => {
  if (run.status === 'waiting') return '本轮等待用户确认。';
  if (run.status === 'cancelled') return '本轮已取消。';
  if (run.finishedAt) return '这条记录没有最终回复。';
  if (!live) return '实时同步中断，等待新的执行结果。';
  return '等待任务完成…';
};

/**
 * 原样展示并复制可见的回复内容。回传状态由服务端提供，不从回复有无推断。
 * @param props - 本次运行及当前同步状态。
 * @returns 回复正文和复制反馈。
 */
const Reply: React.FC<RunDetailProps> = (props) => {
  const { reply, delivery, status } = props.run;
  const title = status === 'waiting' ? '确认事项' : status === 'cancelled' ? '取消说明' : '最终回复';

  return (
    <section className={styles.reply} aria-label={title}>
      <header>
        <h2>{title}</h2>
        <span data-delivery={delivery}>{DELIVERY_LABELS[delivery]}</span>
        {reply && <CopyButton content={reply} label={`复制${title}`} />}
      </header>
      {reply ? (
        <div className={styles.answer}>{reply}</div>
      ) : (
        <p className={styles.note}>{pendingText(props)}</p>
      )}
    </section>
  );
};

export default Reply;
