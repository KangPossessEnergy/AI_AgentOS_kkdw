/**
 * 按执行次数绘制各智能体的圆弧和圆心统计。
 * @author Codex
 * @date 2026-12-21
 */
import React from 'react';

import styles from './index.less';
import { palette } from '@/components';
import type { DonutProps } from './types';

/**
 * 圆弧使用未取整的占比。点击后查看该智能体的运行记录，键盘用户可从旁边的图例进入。
 * @param props - 按团队顺序排列的分组、总次数和联动操作。
 * @returns 在总次数与当前组次数之间切换的环形图。
 */
const Donut: React.FC<DonutProps> = ({ parts, active, highlight, drill, total }) => {
  const selected = active === null ? null : parts[active];

  return (
    <div className={styles.donut}>
      <svg viewBox="0 0 120 120" onMouseLeave={() => highlight(null)} aria-hidden="true">
        {parts.map(({ ratio, offset, id }, i) => {
          // 单一分组画满整圈，小分组的间隙最多占自身宽度的两成。
          const gap = ratio === 100 ? 0 : Math.min(0.72, ratio * 0.2);
          return ratio > 0 && (
            <circle key={id ?? 'unlinked:'} r="49" cx="60" cy="60" transform="rotate(-90,60,60)" fill="none"
              pathLength="100" stroke={palette[i % palette.length]} strokeWidth={active === i ? 21 : 17}
              strokeDasharray={`${ratio - gap} ${100 - ratio + gap}`} strokeDashoffset={-offset - gap / 2}
              onMouseEnter={() => highlight(i)} onClick={() => drill(id)} />
          );
        })}
      </svg>
      <div>
        <strong>{(selected?.count ?? total).toLocaleString()}</strong>
        <span>{selected?.name ?? '执行总数'}</span>
      </div>
    </div>
  );
};

export default Donut;
