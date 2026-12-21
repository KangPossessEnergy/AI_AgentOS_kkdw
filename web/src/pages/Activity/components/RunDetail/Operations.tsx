/**
 * 当前运行涉及的命令和文件，独立于时间线的中间步骤折叠。
 * @author Codex
 * @date 2026-12-21
 */
import React, { useState } from 'react';

import Command from './Command';
import FilePatch from './FilePatch';
import styles from './operations.less';
import OperationToolbar from './OperationToolbar';
import type { Scope, RunDetailProps } from './types';

/**
 * 同一文件可多次修改，摘要按路径去重，具体补丁仍保留每次操作的先后次序。
 * @param props - 当前消息的一次运行记录。
 * @returns 操作筛选和明细。历史只有概括步骤时沿用原时间线。
 */
const Operations: React.FC<Pick<RunDetailProps, 'run'>> = ({ run }) => {
  const [scope, setScope] = useState<Scope>('all'); // 当前查看的工具类别
  const [expanded, setExpanded] = useState(true); // 长任务可手动收起全部明细
  const steps = run.steps.filter((step) => step.command || step.files?.length);
  const files = steps.flatMap((step) => step.files ?? []);
  const commands = steps.filter((step) => step.command).length;
  const count = new Set(files.map((file) => file.path)).size;
  const latest = files.findLast((file) => !!file.diff && !file.hidden);
  if (!steps.length) return null;

  // 收起时也能通过类别按钮直接打开对应的命令或文件。
  const show = (next: Scope): void => {
    setScope(next);
    setExpanded(true);
  };

  return (
    <section className={styles.operations} aria-label="操作明细">
      <OperationToolbar
        scope={scope}
        commands={commands}
        count={count}
        expanded={expanded}
        toggle={() => setExpanded(!expanded)}
        show={show}
      />
      <div hidden={!expanded}>
        {steps.map((step, i) => (
          <React.Fragment key={`${step.at}-${i}`}>
            {scope !== 'files' && <Command step={step} />}
            {scope !== 'commands' &&
              step.files?.map((file, j) => (
                <FilePatch key={`${file.path}-${j}`} file={file} latest={file === latest} step={step} />
              ))}
          </React.Fragment>
        ))}
      </div>
    </section>
  );
};

export default Operations;
