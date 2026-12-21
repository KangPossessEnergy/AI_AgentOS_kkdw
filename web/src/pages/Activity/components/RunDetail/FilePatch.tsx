/**
 * 文件操作的路径、增删统计和只读补丁。
 * @author Codex
 * @date 2026-12-21
 */
import { ChevronRight, FileCode2 } from 'lucide-react';
import React, { useId, useMemo, useState } from 'react';

import styles from './operations.less';
import { clock } from '../../utils/activity';
import { readPatch } from '../../utils/patch';
import type { FilePatchProps } from './types';

const CHANGE_LABELS = { add: '新增', update: '修改', delete: '删除', move: '移动', unknown: '变更' } as const;

/**
 * 标记变更种类、尚未确认的结果和不完整的片段。
 * @param props - 文件元数据及本次调用的结果。
 * @returns 明细栏内的操作与状态标签。
 */
const FileStatus: React.FC<Pick<FilePatchProps, 'file' | 'step'>> = ({ file, step }) => (
  <>
    <span>{CHANGE_LABELS[file.kind]}</span>
    {step.outcome === 'failed' && <span data-result="failed">失败</span>}
    {step.outcome === 'running' && <span data-result="running">进行中</span>}
    {step.outcome === 'unknown' && <span>未确认</span>}
    {file.truncated && !file.hidden && <span className={styles.partial}>已截断</span>}
  </>
);

/**
 * 对每次写入单独呈现差异，移位时保留原路径。缺失和被隐藏的差异均不当作零改动。
 * @param props - 关联的步骤、单文件补丁及默认展开条件。
 * @returns 文件摘要与可切换的补丁内容，只以纯文本呈现。
 */
const FilePatch: React.FC<FilePatchProps> = ({ file, latest, step }) => {
  const [expanded, setExpanded] = useState<boolean>(); // 未手动切换时跟随最近一次有内容的补丁
  const panelId = useId();
  const patch = useMemo(() => readPatch(file), [file]);
  const open = Boolean(patch && (expanded ?? latest));

  return (
    <div className={styles.card}>
      <button
        type="button"
        className={styles.file}
        disabled={!patch}
        aria-expanded={open}
        aria-controls={patch ? panelId : undefined}
        onClick={() => setExpanded(!open)}
      >
        <FileCode2 size={15} aria-hidden />
        <span className={styles.path}>
          {file.previousPath && <span>{file.previousPath} → </span>}
          {file.path}
        </span>
        <FileStatus file={file} step={step} />
        {patch ? (
          <span className={styles.counts} title="仅统计已展示的补丁行">
            <b>+{patch.added}</b>
            <b>−{patch.removed}</b>
          </span>
        ) : (
          <span>{file.hidden ? '差异已隐藏' : '未提供差异'}</span>
        )}
        <time dateTime={step.at}>{clock(step.at)}</time>
        {patch && <ChevronRight size={16} className={styles.caret} aria-hidden />}
      </button>
      {patch && (
        <div id={panelId} hidden={!open} className={styles.patch}>
          {open &&
            patch.lines.map(({ text, kind, before, after }, index) => (
              <div key={index} data-line={kind} data-numbered={before !== undefined || after !== undefined}>
                <span aria-hidden>{before}</span>
                <span aria-hidden>{after}</span>
                <code>{text}</code>
              </div>
            ))}
        </div>
      )}
    </div>
  );
};

export default FilePatch;
