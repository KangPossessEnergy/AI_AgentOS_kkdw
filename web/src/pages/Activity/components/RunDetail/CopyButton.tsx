/**
 * 命令和最终回复共用的纯文本复制操作。
 * @author Codex
 * @date 2026-12-21
 */
import { Check, Copy } from 'lucide-react';
import React, { useEffect, useState } from 'react';

import styles from './index.less';
import type { CopyProps } from './types';

/**
 * 使用浏览器剪贴板复制原文并保留换行，不执行或解析命令。
 * @param props - 当前可见内容和操作名称。
 * @returns 复制按钮，浏览器拒绝写入时提示手动复制。
 */
const CopyButton: React.FC<CopyProps> = ({ content, label }) => {
  const [feedback, setFeedback] = useState(''); // 仅在本次点击后短暂展示结果

  // 重置提示，离开详情后不再更新按钮状态。
  useEffect(() => {
    if (!feedback) return;
    const timer = window.setTimeout(() => setFeedback(''), 2400);
    return () => window.clearTimeout(timer);
  }, [feedback]);

  // 只写入界面正在显示的文本，剪贴板不可用时保留手动选择入口。
  const copy = async (): Promise<void> => {
    try {
      await navigator.clipboard.writeText(content);
      setFeedback('已复制');
    } catch {
      setFeedback('请手动复制');
    }
  };

  return (
    <button type="button" className={styles.copy} aria-label={label} title={label} onClick={copy}>
      {feedback === '已复制' ? <Check size={14} /> : <Copy size={14} />}
      <span aria-live="polite">{feedback || '复制'}</span>
    </button>
  );
};

export default CopyButton;
