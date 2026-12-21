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
  const end = finishedAt ? Date.parse(finishedAt) : now;
  const seconds = Math.max(0, (end - Date.parse(receivedAt)) / 1000);
  const duration =
    seconds < 60
      ? `${seconds.toFixed(1)} 秒`
      : `${Math.floor(seconds / 60)} 分 ${Math.floor(seconds % 60)} 秒`;
  return (
    <span className={styles.elapsed}>
      <Clock3 size={14} aria-hidden />
      {run.source === 'history' ? 'Codex 耗时' : '总耗时'} {duration}
    </span>
  );
};

export default Elapsed;
