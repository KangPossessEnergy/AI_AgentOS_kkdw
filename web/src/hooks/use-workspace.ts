import { useOutletContext } from 'umi';

import type { Workspace } from './use-dashboard';
import type { Agent, RunFilter, RunRow, Schedule } from '@/types/Dashboard';

export interface WorkspaceContext {
  workspace: Workspace;
  running: Set<string>;
  openAgent: (agent: Agent) => void;
  openTask: (task: Schedule) => void;
  openRun: (run: RunRow) => void;
  showRuns: (filter: RunFilter) => void;
}

/** 业务页面共用布局持有的数据快照与弹窗入口。 */
export const useWorkspace = (): WorkspaceContext => useOutletContext<WorkspaceContext>();
