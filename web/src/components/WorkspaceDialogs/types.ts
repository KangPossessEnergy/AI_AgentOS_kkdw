import type { Source, Workspace } from '@/hooks/use-dashboard';
import type { Agent, RunFilter, RunRow, Schedule } from '@/types/Dashboard';

export type Panel =
  | { type: 'search' | 'settings' | 'alerts' }
  | { type: 'agent'; agent: Agent }
  | { type: 'run'; run: RunRow }
  | { type: 'task'; task: Schedule }
  | { type: 'editor'; task?: Schedule; agentId?: string };

export interface DialogProps {
  panel: Panel;
  workspace: Workspace;
  open: (panel: Panel) => void;
  close: () => void;
  history: (filter: RunFilter) => void;
  settings: (name: string, source: Source) => void;
}
