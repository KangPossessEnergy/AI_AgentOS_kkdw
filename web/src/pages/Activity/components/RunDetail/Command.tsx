/**
 * 按工具调用展示原命令和退出状态。
 * @author Codex
 * @date 2026-12-21
 */
import React from 'react';
import { Terminal } from 'lucide-react';

import CopyButton from './CopyButton';
import styles from './operations.less';
import { clock } from '../../utils/activity';
import type { OperationProps } from './types';

const OUTCOMES = { running: '执行中', succeeded: '成功', failed: '失败', unknown: '结果未确认' } as const;

/**
 * 同一次命令从开始到结束只占一行操作记录，结束后再补充真实退出码。
 * @param props - 包含命令文本的工具步骤。
 * @returns 允许选择和复制的命令块。
 */
const Command: React.FC<OperationProps> = ({ step }) => {
  const { command, exitCode, at } = step;
  const result = step.outcome ?? 'unknown';
  if (!command) return null;

  return (
    <div className={styles.card}>
      <header className={styles.command}>
        <Terminal size={16} aria-hidden />
        <span>运行命令</span>
        <time dateTime={at}>{clock(at)}</time>
        <span data-result={result}>
          {OUTCOMES[result]}
          {exitCode !== undefined && ` · 退出码 ${exitCode}`}
        </span>
        <CopyButton label="复制命令" content={command} />
      </header>
      <pre className={styles.source}>
        <code>{command}</code>
      </pre>
    </div>
  );
};

export default Command;
