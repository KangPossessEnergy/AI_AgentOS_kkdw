/**
 * 智能体执行占比的图例和键盘入口。
 * @author Codex
 * @date 2026-12-21
 */
import React from 'react';

import styles from './index.less';
import { palette } from '@/components';
import type { DistributionProps } from './types';

/**
 * 各组百分比独立四舍五入，悬停或键盘聚焦可核对原始次数。
 * @param props - 环形图的分组结果、当前高亮项与交互回调。
 * @returns 按图例顺序排列的运行记录入口。
 */
const Legend: React.FC<DistributionProps> = ({ parts, active, highlight, drill }) => (
  <div className={styles.distribution}>
    {parts.map(({ id, name, ratio, count }, i) => (
      <button type="button" className={active === i ? styles.hovered : ''} key={id ?? 'unlinked:'}
        onClick={() => drill(id)} onMouseEnter={() => highlight(i)} onMouseLeave={() => highlight(null)}
        onFocus={() => highlight(i)} onBlur={() => highlight(null)} title={`${name} · ${count} 次`}>
        <svg width="10" height="10" aria-hidden="true">
          <rect width="10" height="10" rx="3" fill={palette[i % palette.length]} />
        </svg>
        <span>{name}</span>
        <b>{Math.round(ratio)}%</b>
      </button>
    ))}
  </div>
);

export default Legend;
