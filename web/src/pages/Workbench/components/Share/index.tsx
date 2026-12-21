import React, { useState } from 'react';

import styles from './index.less';
import PeriodSelect from '../PeriodSelect';
import { Empty, palette } from '@/components';
import type { Agent } from '@/types/Dashboard';
import { agentShares } from '../../utils/charts';
import type { ChartProps } from '../../types/Charts';

interface ShareProps extends ChartProps {
  agents: Agent[];
}

// 悬停或键盘聚焦时联动图例和环形图。
const Share: React.FC<ShareProps> = ({ agents, days, showRuns }) => {
  const [period, setPeriod] = useState(7);
  const [active, setActive] = useState<number | null>(null);

  const range = days.slice(-period);
  const runs = range.flatMap(day => day.runs);
  const parts = agentShares(agents, runs);
  const selected = active === null ? null : parts[active];

  const drill = (agentId?: string): void => {
    showRuns({ agentId: agentId ?? 'unlinked:', from: range[0].date, until: range.at(-1)!.date });
  };

  return (
    <section className="panel">
      <header className="section-head">
        <h2>智能体执行占比</h2>
        <PeriodSelect title="智能体执行占比" value={period} change={setPeriod} />
      </header>
      {!runs.length ? <Empty>该时段暂无运行记录</Empty> : (
        <div className={styles.body}>
          <div className={styles.donut}>
            <svg viewBox="0 0 120 120" onMouseLeave={() => setActive(null)} aria-hidden="true">
              {parts.map(({ ratio, offset, id }, i) => {
                const gap = ratio === 100 ? 0 : Math.min(0.72, ratio * 0.2);
                return ratio > 0 && (
                  <circle key={id ?? 'unlinked:'} r="49" cx="60" cy="60" transform="rotate(-90,60,60)" fill="none"
                    pathLength="100" stroke={palette[i % palette.length]} strokeWidth={active === i ? 21 : 17}
                    strokeDasharray={`${ratio - gap} ${100 - ratio + gap}`} strokeDashoffset={-offset - gap / 2}
                    onMouseEnter={() => setActive(i)} onClick={() => drill(id)} />
                );
              })}
            </svg>
            <div>
              <strong>{(selected?.count ?? runs.length).toLocaleString()}</strong>
              <span>{selected?.name ?? '执行总数'}</span>
            </div>
          </div>
          <div className={styles.distribution}>
            {parts.map(({ id, name, ratio, count }, i) => (
              <button type="button" className={active === i ? styles.hovered : ''} key={id ?? 'unlinked:'}
                onClick={() => drill(id)} onMouseEnter={() => setActive(i)} onMouseLeave={() => setActive(null)}
                onFocus={() => setActive(i)} onBlur={() => setActive(null)} title={`${name} · ${count} 次`}>
                <i style={{ background: palette[i % palette.length] }} />
                <span>{name}</span>
                <b>{Math.round(ratio)}%</b>
              </button>
            ))}
          </div>
        </div>
      )}
    </section>
  );
};

export default Share;
