/**
 * 命令和文件的数量、分类展示及收起开关。
 * @author Codex
 * @date 2026-12-21
 */
import React from 'react';
import { ChevronUp, FileCode2, Terminal } from 'lucide-react';

import styles from './operations.less';
import type { ToolbarProps } from './types';

/**
 * 在该条消息的操作记录内筛选，保留下方原始步骤和最终答复。
 * @param props - 命令与文件数量、已选类型、展开状态和切换方法。
 * @returns 分类按钮和整体收起入口。
 */
const OperationToolbar: React.FC<ToolbarProps> = ({ scope, commands, count, expanded, toggle, show }) => (
  <div className={styles.toolbar}>
    <button type="button" aria-pressed={scope === 'all'} onClick={() => show('all')}>
      全部
    </button>
    <button
      type="button"
      aria-pressed={scope === 'commands'}
      onClick={() => show('commands')}
      disabled={!commands}
    >
      <Terminal size={14} aria-hidden />
      {commands} 条命令
    </button>
    <button type="button" aria-pressed={scope === 'files'} onClick={() => show('files')} disabled={!count}>
      <FileCode2 size={14} aria-hidden />
      {count} 个文件
    </button>
    <button type="button" aria-expanded={expanded} onClick={toggle}>
      {expanded ? '收起' : '展开'}
      <ChevronUp size={14} aria-hidden />
    </button>
  </div>
);

export default OperationToolbar;
