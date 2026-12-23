/**
 * 执行过程按记录顺序展示，工具开始与完成时间独立保留。
 * @author Codex
 * @date 2026-12-21
 */
import React, { useState } from 'react';
import {
  Check,
  CircleAlert,
  Inbox,
  Info,
  MessageSquare,
  Rocket,
  Send,
  Sparkles,
  Terminal,
} from 'lucide-react';

import Elapsed from './Elapsed';
import styles from './index.less';
import Operations from './Operations';
import { clock } from '../../utils/activity';
import type { RunDetailProps } from './types';

const ICONS = {
  received: Inbox,
  started: Rocket,
  tool_start: Terminal,
  tool_end: Check,
  progress: MessageSquare,
  generated: Sparkles,
  delivered: Send,
  error: CircleAlert,
  notice: Info,
};

/**
 * 步骤较多时折叠中间过程，固定展示首条和最近四条，新的执行结果无需手动展开。
 * @param props - 对应单次运行的步骤和连接状态。
 * @returns 可展开全部步骤的有序时间线。
 */
const Timeline: React.FC<RunDetailProps> = ({ run, live }) => {
  const [expanded, setExpanded] = useState(false); // 切换消息时由详情的记录标识重置展开状态
  const { steps, toolCount, totalTokens } = run;
  const hidden = steps.length - 5;
  return (
    <section className={styles.timeline} aria-label="执行过程">
      <header className="section-head">
        <h2>{run.status === 'handled' ? '处理过程' : 'Codex 执行过程'}</h2>
        <Elapsed run={run} live={live} />
        {toolCount !== undefined && <span className={styles.elapsed}>工具调用 {toolCount} 次</span>}
        {totalTokens !== undefined && (
          <span className={styles.elapsed} title={String(totalTokens)}>
            累计消耗 {totalTokens >= 1000 ? Math.round(totalTokens / 100) / 10 + 'k' : totalTokens} tokens
          </span>
        )}
      </header>
      <Operations run={run} />
      {!steps.length && <p className={styles.note}>暂无步骤记录</p>}
      <ol aria-live="polite" aria-relevant="additions text">
        {steps.map(({ at, kind, text }, index) => {
          if (index > 0 && index <= hidden && !expanded) return null;
          const Icon = ICONS[kind];
          return (
            <li key={`${index}-${at}-${kind}`} data-kind={kind}>
              <span className={styles.node}>
                <Icon size={13} aria-hidden />
              </span>
              <time dateTime={at}>{clock(at)}</time>
              <div>
                <p>{text}</p>
                {!index && hidden > 0 && (
                  <button
                    type="button"
                    className="link"
                    aria-expanded={expanded}
                    onClick={() => setExpanded(!expanded)}
                  >
                    {expanded ? '收起中间步骤' : `展开中间 ${hidden} 个步骤`}
                  </button>
                )}
              </div>
            </li>
          );
        })}
      </ol>
    </section>
  );
};

export default Timeline;
