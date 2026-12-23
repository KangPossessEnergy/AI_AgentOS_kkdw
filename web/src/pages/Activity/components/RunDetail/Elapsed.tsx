/**
 * 按接收到结束的时间差显示耗时。
 * @author Codex
 * @date 2026-12-21
 */
import { Clock3 } from 'lucide-react';
import React, { useEffect, useState } from 'react';

import styles from './index.less';
import type { RunDetailProps } from './types';

/**
 * 和飞书任务卡一样四舍五入到秒，历史记录未提供卡片计时的仍单独标注。
 * @param milliseconds - 卡片在执行结束时记录的时长。
 * @returns 按分钟和秒显示的耗时。
 */
const cardDuration = (milliseconds: number): string => {
  const seconds = Math.max(1, Math.round(milliseconds / 1000));
  if (seconds < 60) return `${seconds} 秒`;
  const minutes = Math.floor(seconds / 60);
  return seconds % 60 ? `${minutes} 分 ${seconds % 60} 秒` : `${minutes} 分钟`;
};

/**
 * 状态仍在更新时每秒刷新耗时，历史记录只计算有依据的 Codex 执行时间。
 * @param props - 选中记录及同步是否仍可用。
 * @returns 已结束的总耗时、运行中经过的时长，或在失联时不显示估算。
 */
const Elapsed: React.FC<RunDetailProps> = ({ run, live }) => {
  const [now, setNow] = useState(Date.now); // 仅供尚未结束的运行计时
  const { receivedAt, finishedAt } = run;

  // 运行结束、失去同步或退出详情后停止计时，不影响飞书监听。
  useEffect(() => {
    if (finishedAt || !live) return;
    const timer = window.setInterval(() => setNow(Date.now()), 1000);
    return () => window.clearInterval(timer);
  }, [finishedAt, live]);

  if (!finishedAt && !live) return null;
  if (run.cardDurationMs !== undefined) {
    return (
      <span className={styles.elapsed}>
        <Clock3 size={14} aria-hidden />
        卡片耗时 {cardDuration(run.cardDurationMs)}
      </span>
    );
  }
  const end = finishedAt ? Date.parse(finishedAt) : now;
  const seconds = Math.max(0, (end - Date.parse(receivedAt)) / 1000);
  const label = run.source === 'history' ? 'Codex 耗时' : run.status === 'waiting' ? '本轮耗时' : '总耗时';
  const duration =
    seconds < 60
      ? `${seconds.toFixed(1)} 秒`
      : `${Math.floor(seconds / 60)} 分 ${Math.floor(seconds % 60)} 秒`;
  return (
    <span className={styles.elapsed}>
      <Clock3 size={14} aria-hidden />
      {label} {duration}
    </span>
  );
};

export default Elapsed;
