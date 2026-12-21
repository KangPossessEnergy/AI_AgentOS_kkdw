import React from 'react';

import styles from './index.less';
import Share from './components/Share';
import Trend from './components/Trend';
import Metrics from './components/Metrics';
import Welcome from './components/Welcome';
import { Recent } from '@/components/RunTable';
import { useWorkspace } from '@/hooks/use-workspace';

// 工作台
const Workbench: React.FC = () => {
  const { workspace, showRuns, openRun, running } = useWorkspace();
  const { data, days, rows, date, reviewing } = workspace;

  const viewAll = (): void => showRuns(reviewing ? { from: date, until: date } : {});

  return (
    <>
      <Welcome workspace={workspace} active={running.size} />
      <Metrics days={days} showRuns={showRuns} reviewing={reviewing} />
      <div className={styles.charts}>
        <Trend days={days} showRuns={showRuns} />
        <Share days={days} agents={data.agents} showRuns={showRuns} />
      </div>
      <Recent agents={data.agents} rows={reviewing ? days.at(-1)!.runs : rows}
        reviewing={reviewing} more={viewAll} open={openRun} />
    </>
  );
};

export { Workbench };
export default Workbench;
